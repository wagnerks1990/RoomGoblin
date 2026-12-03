"""Exercise cold snapshot rollback with real SQLite and a fake Docker boundary."""
import importlib.util
import ast
from contextlib import closing
import gc
import json
from pathlib import Path
import sqlite3
import subprocess
import sys
import tempfile
import unittest
from types import SimpleNamespace
from unittest.mock import patch
import urllib.parse

SPEC = importlib.util.spec_from_file_location("music_updates", Path(__file__).resolve().parents[1] / "host-agent/music_updates.py")
module = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(module)
IMAGE = module.IMAGE


class HostMusicUpdatesTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.deployment = self.root / "deployment"
        self.data = self.deployment / "data"
        self.data.mkdir(parents=True)
        self.compose = self.deployment / "docker-compose.yml"
        self.compose.write_text("services:\n  music:\n    image: " + IMAGE + ":2.10.8\n    network_mode: host\n")
        with sqlite3.connect(self.data / "library.db") as db:
            db.execute("CREATE TABLE saved (name TEXT)")
            db.execute("INSERT INTO saved VALUES ('original')")
        (self.data / "queue.json").write_text('["preserved-item"]')
        (self.data / "settings.json").write_text('{"server_id":"fixture"}')
        self.item = {"Id": "container-1", "Image": "sha256:old", "State": {"Running": True},
            "Config": {"Image": IMAGE + ":2.10.8", "Env": ["PYTHONPATH=/data/.roomgoblin-compat"], "Entrypoint": ["/bin/sh"], "Cmd": ["/data/.roomgoblin-compat/wait-for-lan.sh"],
              "Labels": {"com.docker.compose.project.working_dir": str(self.deployment), "com.docker.compose.project.config_files": str(self.compose), "com.docker.compose.project": "music", "com.docker.compose.service": "music"}},
            "Mounts": [{"Type": "bind", "Source": str(self.data), "Destination": "/data", "RW": True}], "HostConfig": {"NetworkMode": "host"}}
        self.commands = []
        def run(args, timeout, check):
            self.commands.append(args)
            output = ""
            if args[:2] == ["docker", "inspect"]:
                output = json.dumps([self.item])
            elif args[:3] == ["docker", "image", "inspect"]:
                output = json.dumps([{"Id": "sha256:new", "RepoDigests": [IMAGE + "@sha256:" + "a" * 64]}])
            elif args[:2] == ["docker", "stop"]:
                self.item["State"]["Running"] = False
            elif args[:2] == ["docker", "start"]:
                self.item["State"]["Running"] = True
            elif args[:2] == ["docker", "compose"] and "up" in args:
                self.item["State"]["Running"] = True
                self.item["Config"]["Image"] = next(line.split("image: ", 1)[1] for line in self.compose.read_text().splitlines() if "image: " in line)
                if ":2.10.9" in self.compose.read_text():
                    self.item["Image"] = "sha256:new"
                    with sqlite3.connect(self.data / "library.db") as db:
                        db.execute("UPDATE saved SET name='migrated'")
                    (self.data / "new-schema.json").write_text("new")
                else:
                    self.item["Image"] = "sha256:old"
            return SimpleNamespace(returncode=0, stdout=output)
        self.core = SimpleNamespace(run=run, APPLIANCE_MUTATION_LOCK=self.root / "lock")
        self.manager = module.MusicUpdates(self.core, self.root / "journal")
        self.allowed = patch.object(module, "ROOTS", (self.deployment,))
        self.allowed.start()
        self.addCleanup(self.allowed.stop)

    def job(self):
        job = {**self.manager.inspect(), "id": "123", "version": "2.10.9", "previousVersion": "2.10.8", "startedAt": 1}
        self.manager.save(job, "preparing")
        return job

    def execute(self, healthy):
        self.manager.healthy = healthy
        with patch.object(module, "release", return_value={"version": "2.10.9"}):
            self.manager.execute(self.job(), SimpleNamespace(close=lambda: None))

    def test_failed_upgrade_restores_old_database_and_exact_compose(self):
        original = self.compose.read_bytes()
        def healthy(version, image_id):
            if version == "2.10.9":
                raise RuntimeError("injected unhealthy image")
            self.assertEqual(image_id, "sha256:old")
        self.execute(healthy)
        self.assertEqual(self.manager.read()["stage"], "rolled-back")
        self.assertEqual(self.compose.read_bytes(), original)
        with sqlite3.connect(self.data / "library.db") as db:
            self.assertEqual(db.execute("SELECT name FROM saved").fetchone()[0], "original")
        self.assertFalse((self.data / "new-schema.json").exists())
        self.assertEqual(json.loads((self.data / "queue.json").read_text()), ["preserved-item"])
        self.assertTrue((self.deployment / "data.roomgoblin-failed-123/new-schema.json").exists())

    def test_official_versions_order_beta_rc_and_stable_without_nightlies(self):
        versions = ["2.10.15", "2.11.0b7", "2.11.0b14", "2.11.0rc1", "2.11.0", "2.11.1"]
        self.assertEqual(sorted(reversed(versions), key=module.version_key), versions)
        for value in ("nightly", "latest", "3.0.0", "2.11.0.dev1", "2.11.0b7@sha256:bad", "../2.10.15"):
            with self.assertRaises(RuntimeError):
                module.version_key(value)

    def test_catalog_accepts_only_official_non_draft_release_tags(self):
        rows = [{"tag_name": "2.11.0b14", "prerelease": True}, {"tag_name": "2.10.15", "prerelease": False},
                {"tag_name": "2.11.0rc1", "prerelease": True}, {"tag_name": "nightly", "prerelease": True},
                {"tag_name": "2.11.0", "draft": True}, {"tag_name": "2.11.0b7", "prerelease": False}]
        with patch.object(module, "public_json", return_value=rows):
            self.assertEqual([r["version"] for r in module.releases()], ["2.11.0rc1", "2.11.0b14", "2.10.15"])
        with patch.object(module, "public_json", return_value=rows[0]) as fetch:
            self.assertEqual(module.release("2.11.0b14")["channel"], "beta")
            self.assertTrue(fetch.call_args.args[0].endswith("/tags/2.11.0b14"))
            with self.assertRaises(RuntimeError):
                module.release()

    def beta_with_stable_snapshot(self):
        folder = self.manager.root / "100"
        folder.mkdir(parents=True)
        module.copy_data(self.data, folder / "data")
        (folder / "compose").write_bytes(self.compose.read_bytes())
        point = {**self.manager.inspect(), "id": "100", "version": "2.10.8", "startedAt": 1,
                 "snapshotComplete": True, "serverId": "fixture"}
        module.atomic_json(folder / "restore-point.json", point)
        self.item["Config"]["Image"] = IMAGE + ":2.11.0b7"
        self.compose.write_text(self.compose.read_text().replace("2.10.8", "2.11.0b7"))
        with sqlite3.connect(self.data / "library.db") as db:
            db.execute("UPDATE saved SET name='working-beta'")
        return point

    def run_downgrade(self, healthy, restore="100"):
        self.manager.healthy = healthy
        job = self.job()
        job.update(serverId="fixture", restorePoint=restore)
        with patch.object(module, "release", return_value={"version": "2.10.9"}), patch.object(module, "public_json", return_value={"server_id": "fixture", "server_version": "2.11.0b7"}):
            self.manager.execute(job, SimpleNamespace(close=lambda: None))

    def test_downgrade_uses_older_snapshot_and_retains_current_beta_backup(self):
        self.beta_with_stable_snapshot()
        original_run = self.core.run
        def check_before_migration(args, timeout, check):
            if args[:2] == ["docker", "compose"] and "up" in args:
                with sqlite3.connect(self.data / "library.db") as db:
                    self.assertEqual(db.execute("SELECT name FROM saved").fetchone()[0], "original")
            return original_run(args, timeout, check)
        self.core.run = check_before_migration
        def healthy(version, _):
            with sqlite3.connect(self.data / "library.db") as db:
                self.assertEqual(db.execute("SELECT name FROM saved").fetchone()[0], "migrated")
            # Fake Docker migration ran only after the old data was restored.
        self.run_downgrade(healthy)
        self.assertEqual(self.manager.read()["stage"], "succeeded")
        with sqlite3.connect(self.manager.root / "123/data/library.db") as db:
            self.assertEqual(db.execute("SELECT name FROM saved").fetchone()[0], "working-beta")
        manifest = json.loads((self.manager.root / "123/restore-point.json").read_text())
        self.assertEqual(manifest["version"], "2.11.0b7")
        self.assertTrue((self.deployment / "data.roomgoblin-before-123").is_dir())

    def test_failed_downgrade_rolls_back_to_matching_beta_image_and_data(self):
        self.beta_with_stable_snapshot()
        def healthy(version, _):
            if version == "2.10.9":
                raise RuntimeError("injected")
        self.run_downgrade(healthy)
        self.assertEqual(self.manager.read()["stage"], "rolled-back")
        self.assertIn(":2.11.0b7", self.compose.read_text())
        with sqlite3.connect(self.data / "library.db") as db:
            self.assertEqual(db.execute("SELECT name FROM saved").fetchone()[0], "working-beta")

    def test_downgrade_rejects_missing_cross_deployment_and_newer_data(self):
        point = self.beta_with_stable_snapshot()
        for change in ({"version": "2.11.0b7"}, {"serverId": "other"}, {"data": "/unrelated"}, {"snapshotComplete": False}):
            module.atomic_json(self.manager.root / "100/restore-point.json", {**point, **change})
            self.run_downgrade(lambda *_: None)
            self.assertEqual(self.manager.read()["stage"], "failed")
        self.run_downgrade(lambda *_: None, "../100")
        self.assertFalse(any(command[:2] == ["docker", "stop"] for command in self.commands))

    def test_legacy_cold_snapshot_is_preserved_before_job_replacement(self):
        self.execute(lambda *_: None)
        (self.manager.root / "123/restore-point.json").unlink()
        current = self.manager.inspect()
        points = self.manager.restore_points(current, "fixture")
        self.assertEqual(points, [{"id": "123", "version": "2.10.8", "createdAt": 1}])
        self.manager.preserve_legacy_point(current, "fixture")
        self.manager.journal.unlink()
        self.assertEqual(self.manager.restore_points(current, "fixture"), points)

    def test_restore_point_cannot_relabel_another_stored_server_identity(self):
        self.beta_with_stable_snapshot()
        (self.manager.root / "100/data/settings.json").write_text('{"server_id":"replaced"}')
        self.assertEqual(self.manager.restore_points(self.manager.inspect(), "fixture"), [])
        self.run_downgrade(lambda *_: None)
        self.assertEqual(self.manager.read()["stage"], "failed")
        self.assertFalse(any(command[:2] == ["docker", "stop"] for command in self.commands))

    def test_manual_start_requires_catalog_and_explicit_restore_confirmation(self):
        self.beta_with_stable_snapshot()
        self.manager.catalog = {"serverId": "fixture", "builds": [{"version": "2.10.9", "requiresRestore": True, "restorePoints": ["100"]}]}
        self.manager.catalog_at = module.time.monotonic()
        for extra in ({}, {"restorePoint": "100"}, {"restorePoint": "../100", "confirmRestore": "RESTORE_MUSIC_ASSISTANT_SNAPSHOT"}):
            with self.assertRaises(RuntimeError):
                self.manager.start({"version": "2.10.9", "confirm": "UPDATE_MUSIC_ASSISTANT", **extra})
        with patch.object(module.threading, "Thread") as thread:
            self.manager.start({"version": "2.10.9", "confirm": "UPDATE_MUSIC_ASSISTANT", "restorePoint": "100", "confirmRestore": "RESTORE_MUSIC_ASSISTANT_SNAPSHOT"})
            thread.return_value.start.assert_called_once()
            thread.call_args.kwargs["args"][1].close()

    def test_catalog_marks_downgrades_and_never_automatically_replaces_beta_with_older_stable(self):
        self.beta_with_stable_snapshot()
        stable = {"version": "2.10.9", "channel": "stable", "url": "official"}
        beta = {"version": "2.11.0b14", "channel": "beta", "url": "official"}
        with patch.object(module, "release", return_value=stable), patch.object(module, "releases", return_value=[dict(stable), beta]), patch.object(module, "public_json", return_value={"server_id": "fixture", "server_version": "2.11.0b7"}):
            catalog = self.manager.check_now()
        self.assertFalse(catalog["available"])
        self.assertEqual(catalog["currentVersion"], "2.11.0b7")
        self.assertTrue(catalog["builds"][0]["requiresRestore"])
        self.assertEqual(catalog["builds"][0]["restorePoints"], ["100"])
        self.assertFalse(catalog["builds"][1]["requiresRestore"])

    def test_mismatched_running_version_cannot_be_labelled_as_a_restore_point(self):
        job = self.job()
        job["serverId"] = "fixture"
        with patch.object(module, "release", return_value={"version": "2.10.9"}), patch.object(module, "public_json", return_value={"server_id": "fixture", "server_version": "2.11.0b7"}):
            self.manager.execute(job, SimpleNamespace(close=lambda: None))
        self.assertEqual(self.manager.read()["stage"], "failed")
        self.assertFalse(any(command[:2] == ["docker", "stop"] for command in self.commands))

    def test_interrupted_selected_data_swap_restores_current_beta_on_restart(self):
        self.beta_with_stable_snapshot()
        save = self.manager.save
        def interrupt(job, stage, **fields):
            save(job, stage, **fields)
            if stage == "restoring-selected":
                # Simulate power loss between the two directory renames.
                self.data.rename(self.data.with_name("data.roomgoblin-before-123"))
                raise KeyboardInterrupt()
        self.manager.save = interrupt
        with self.assertRaises(KeyboardInterrupt):
            self.run_downgrade(lambda *_: None)
        self.manager.save = save
        self.manager.startup_recover()
        self.assertEqual(self.manager.read()["stage"], "rolled-back")
        with sqlite3.connect(self.data / "library.db") as db:
            self.assertEqual(db.execute("SELECT name FROM saved").fetchone()[0], "working-beta")

    def test_health_waits_for_running_status_after_version_is_visible(self):
        states = ["starting", "starting", "running"]
        def info(_):
            return {"server_version": "2.10.8", "status": states.pop(0)}
        with patch.object(module, "public_json", side_effect=info) as reads, patch.object(module.time, "sleep") as sleep:
            self.manager.healthy("2.10.8", "sha256:old")
        self.assertEqual(reads.call_count, 3)
        self.assertEqual(sleep.call_count, 2)

    def test_stopping_or_wrong_image_and_version_never_pass_readiness(self):
        for status, version, image in [("stopping", "2.10.8", "sha256:old"), ("running", "2.10.9", "sha256:old"), ("running", "2.10.8", "sha256:other")]:
            with self.subTest(status=status, version=version, image=image):
                with patch.object(module, "public_json", return_value={"server_version": version, "status": status}), patch.object(module.time, "monotonic", side_effect=[0, 0, 121]), patch.object(module.time, "sleep"):
                    with self.assertRaisesRegex(RuntimeError, "did not become healthy"):
                        self.manager.healthy("2.10.8", image)

    def test_legacy_info_without_status_keeps_image_and_version_compatibility(self):
        with patch.object(module, "public_json", return_value={"server_version": "2.10.8"}):
            self.manager.healthy("2.10.8", "sha256:old")

    def test_rollback_retains_safe_database_failure_phase_and_reason(self):
        error = sqlite3.OperationalError("private file or credential details")
        error.sqlite_errorcode = sqlite3.SQLITE_BUSY
        def healthy(version, _):
            if version == "2.10.9":
                raise error
        self.execute(healthy)
        job = self.manager.status()["job"]
        self.assertEqual(job["stage"], "rolled-back")
        self.assertEqual(job["failureStage"], "verifying")
        self.assertEqual(job["failureReason"], "A database was busy or locked during verification.")
        self.assertIn("Failure during verifying", job["error"])
        self.assertNotIn("private", json.dumps(job))
        restarted = module.MusicUpdates(self.core, self.manager.root)
        self.assertEqual(restarted.status()["job"], job)

    def test_unknown_failure_text_is_never_published(self):
        self.execute(lambda *_: (_ for _ in ()).throw(RuntimeError("secret upstream output")))
        public = self.manager.status()["job"]
        self.assertNotIn("secret", json.dumps(public))
        self.assertIn("failureReason", public)
        self.assertEqual(public["stage"], "rollback-required")

    def test_database_failure_reason_distinguishes_integrity_from_busy(self):
        self.assertEqual(module.failure_reason(sqlite3.DatabaseError("private detail")), "Database verification could not complete.")
        error = sqlite3.OperationalError("private detail")
        error.sqlite_errorcode = sqlite3.SQLITE_LOCKED
        self.assertEqual(module.failure_reason(error), "A database was busy or locked during verification.")
        self.assertEqual(module.failure_reason(PermissionError("private path")), "A required file operation was denied.")
        self.assertEqual(module.failure_reason(OSError(28, "private path")), "Storage ran out of space during the update.")

    def test_integrity_probe_releases_sqlite_locks_before_service_start(self):
        data = self.root / "wal-probe"
        data.mkdir()
        database = data / "library.db"
        with closing(sqlite3.connect(database)) as db:
            db.execute("PRAGMA journal_mode=WAL")
            db.execute("CREATE TABLE saved (name TEXT)")
            db.commit()
        # SQLite connections have cycles. Production must not depend on a later
        # garbage collection to release the native reader locks.
        enabled = gc.isenabled()
        gc.disable()
        try:
            self.manager.check_databases(data)
            result = subprocess.run([sys.executable, "-c", """
import sqlite3, sys
db = sqlite3.connect(sys.argv[1], timeout=0.1)
db.execute('PRAGMA journal_mode=WAL')
db.execute('INSERT INTO saved VALUES (?)', ('service started',))
db.commit()
db.execute('PRAGMA journal_mode=DELETE')
db.close()
""", str(database)], capture_output=True, text=True, timeout=5)
            self.assertEqual(result.returncode, 0, result.stderr)
        finally:
            if enabled:
                gc.enable()
            gc.collect()

    def test_failed_integrity_probe_closes_its_connection(self):
        data = self.root / "invalid-probe"
        data.mkdir()
        (data / "broken.db").write_bytes(b"not a SQLite database")
        connect = sqlite3.connect
        opened = []
        def record(*args, **kwargs):
            connection = connect(*args, **kwargs)
            opened.append(connection)
            return connection
        with patch.object(module.sqlite3, "connect", side_effect=record):
            with self.assertRaises(sqlite3.DatabaseError):
                self.manager.check_databases(data)
        self.assertEqual(len(opened), 1)
        with self.assertRaises(sqlite3.ProgrammingError):
            opened[0].execute("SELECT 1")

    def test_success_pins_digest_and_retains_cold_snapshot(self):
        self.execute(lambda *_: None)
        self.assertEqual(self.manager.read()["stage"], "succeeded")
        self.assertIn(IMAGE + ":2.10.9@sha256:" + "a" * 64, self.compose.read_text())
        with sqlite3.connect(self.manager.root / "123/data/library.db") as db:
            self.assertEqual(db.execute("SELECT name FROM saved").fetchone()[0], "original")

    def test_restart_recovers_interruption_after_new_schema_without_downgrade_in_place(self):
        self.execute(lambda *_: None)
        job = self.manager.read()
        self.manager.save(job, "verifying")
        self.manager.healthy = lambda *_: None
        self.manager.startup_recover()
        self.assertEqual(self.manager.read()["stage"], "rolled-back")
        self.assertFalse((self.data / "new-schema.json").exists())

    def test_preflight_failure_does_not_stop_service(self):
        with patch.object(module, "release", side_effect=RuntimeError("unreachable")):
            self.manager.execute(self.job(), SimpleNamespace(close=lambda: None))
        self.assertEqual(self.manager.read()["stage"], "failed")
        self.assertFalse(any(command[:2] == ["docker", "stop"] for command in self.commands))

    def test_failed_rollback_retains_the_native_appliance_lock(self):
        handle = self.manager.lock()
        self.addCleanup(handle.close)
        self.manager.healthy = lambda *_: (_ for _ in ()).throw(RuntimeError("health failure"))
        with patch.object(module, "release", return_value={"version": "2.10.9"}):
            self.manager.execute(self.job(), handle)
        self.assertEqual(self.manager.read()["stage"], "rollback-required")
        self.assertFalse(handle.closed)
        with self.assertRaisesRegex(RuntimeError, "Another appliance"):
            self.manager.lock()

    def test_partial_snapshot_and_failed_restart_never_replace_live_data(self):
        original = self.compose.read_bytes()
        def partial_copy(source, destination):
            destination.mkdir()
            (destination / "partial.json").write_text("{}")
            raise OSError("snapshot interrupted")
        actual_run = self.core.run
        def fail_start(args, timeout, check):
            if args[:2] == ["docker", "start"]:
                return SimpleNamespace(returncode=1, stdout="")
            return actual_run(args, timeout, check)
        with patch.object(module, "copy_data", side_effect=partial_copy), patch.object(self.core, "run", side_effect=fail_start):
            self.execute(lambda *_: None)
        self.assertEqual(self.manager.read()["stage"], "rollback-required")
        self.assertFalse((self.manager.root / "123/data/queue.json").exists())
        restarted = module.MusicUpdates(self.core, self.manager.root)
        restarted.healthy = lambda *_: None
        restarted.startup_recover()
        self.assertEqual(restarted.read()["stage"], "rolled-back")
        self.assertEqual(self.compose.read_bytes(), original)
        self.assertEqual(json.loads((self.data / "queue.json").read_text()), ["preserved-item"])
        with sqlite3.connect(self.data / "library.db") as db:
            self.assertEqual(db.execute("SELECT name FROM saved").fetchone()[0], "original")
        self.assertFalse((self.data / "partial.json").exists())
        self.assertFalse(any(command[:2] == ["docker", "compose"] for command in self.commands))

    def test_restore_without_snapshot_completion_fails_closed(self):
        job = self.job()
        self.manager.save(job, "rollback-required", stopClaimed=True, deploymentChangeClaimed=True, snapshotComplete=False)
        before = len(self.commands)
        with self.assertRaisesRegex(RuntimeError, "complete cold snapshot"):
            self.manager.rollback(job)
        self.assertEqual(len(self.commands), before)
        self.assertEqual(json.loads((self.data / "queue.json").read_text()), ["preserved-item"])

    def test_foreign_mount_image_network_and_lan_gate_fail_closed(self):
        for key, value in [("Image", "other/image:2.10.8"), ("Entrypoint", ["other"]), ("Env", [])]:
            original = self.item["Config"][key]
            self.item["Config"][key] = value
            with self.assertRaises(RuntimeError):
                self.manager.inspect()
            self.item["Config"][key] = original
        self.item["Mounts"][0]["Source"] = "/other/data"
        with self.assertRaises(RuntimeError):
            self.manager.inspect()

    def test_image_edit_rejects_ambiguous_and_interpolated_yaml(self):
        for source in ["image: ${IMAGE}", "image: " + IMAGE + ":2.10.8\nimage: " + IMAGE + ":2.10.8"]:
            with self.assertRaises(RuntimeError):
                module.replace_image(source, IMAGE + ":2.10.8", IMAGE + ":2.10.9")

    def test_recovery_does_not_restart_healthy_or_intentionally_stopped_service(self):
        for running in (True, False):
            self.item["State"]["Running"] = running
            job = {"id": "recovery", "operation": "recover", "startedAt": 1}
            self.manager.save(job, "recovering")
            with patch.object(module, "public_json", return_value={"server_version": "2.10.8"}):
                self.manager.execute_recovery(job, SimpleNamespace(close=lambda: None))
        self.assertFalse(any(command[:2] == ["docker", "restart"] for command in self.commands))

    def test_interrupted_service_restart_is_not_replayed(self):
        self.manager.save({"id": "recovery", "operation": "recover", "startedAt": 1}, "recovering")
        self.manager.startup_recover()
        self.assertEqual(self.manager.read()["stage"], "failed")
        self.assertEqual(self.commands, [])

    def test_native_recovery_budget_survives_process_restart(self):
        module.atomic_json(self.manager.root / "recovery.json", {"attempts": [int(module.time.time())]})
        with self.assertRaisesRegex(RuntimeError, "cooling down"):
            self.manager.recover({"confirm": "RECOVER_MUSIC_ASSISTANT"})

    def host_handler(self, running=False, pending=False):
        source = ast.parse((Path(__file__).resolve().parents[1] / "host-agent/server.py").read_text())
        handler = next(node for node in source.body if isinstance(node, ast.ClassDef) and node.name == "Handler")
        method = next(node for node in handler.body if isinstance(node, ast.FunctionDef) and node.name == "do_POST")
        context = {"urllib": urllib, "STARTUP_RECOVERY_ACTIVE": False,
                   "MUSIC_UPDATES": SimpleNamespace(status=lambda: {"running": running}),
                   "APP_UPDATE_REQUEST_FILE": SimpleNamespace(exists=lambda: pending),
                   "release_export_freeze": lambda *_: True}
        exec(compile(ast.Module(body=[method], type_ignores=[]), "host-dispatch", "exec"), context)
        result = []
        fake = SimpleNamespace(path="", auth=lambda: True, body=lambda: {"freezeToken": "fixture"}, send_json=lambda code, body: result.append((code, body)))
        return lambda path: (setattr(fake, "path", path), context["do_POST"](fake), result[-1])[-1]

    def test_unfinished_music_job_blocks_host_mutations_but_allows_export_thaw(self):
        invoke = self.host_handler(running=True)
        for path in ("/docker/exec", "/app-updates/start", "/recovery/full/start", "/recovery/export/freeze", "/service/example/restart"):
            self.assertEqual(invoke(path)[0], 423)
        self.assertEqual(invoke("/recovery/export/thaw")[0], 200)

    def test_pending_application_journal_prevents_new_music_jobs(self):
        invoke = self.host_handler(pending=True)
        for path in ("/music-updates/start", "/music-updates/recover"):
            self.assertEqual(invoke(path)[0], 423)


if __name__ == "__main__":
    unittest.main()
