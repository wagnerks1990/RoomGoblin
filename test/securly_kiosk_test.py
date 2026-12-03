import datetime
import importlib.util
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch
from zoneinfo import ZoneInfo

spec = importlib.util.spec_from_file_location(
    'kiosk_monitor', Path(__file__).resolve().parents[1] / 'deploy/securly-kiosk-monitor.py')
monitor = importlib.util.module_from_spec(spec)
spec.loader.exec_module(monitor)


class KioskTests(unittest.TestCase):
    def test_weekday_boundaries_and_weekends(self):
        for date, expected in [('2026-12-03T06:59', False), ('2026-12-03T07:00', True),
                               ('2026-12-03T14:59', True), ('2026-12-03T15:00', False),
                               ('2026-12-04T14:59', True), ('2026-12-05T10:00', False),
                               ('2026-12-06T10:00', False), ('2026-12-07T07:00', True)]:
            with self.subTest(date=date):
                self.assertEqual(monitor.scheduled(datetime.datetime.fromisoformat(date)), expected)

    def test_eastern_schedule_follows_dst(self):
        zone = ZoneInfo('America/New_York')
        for date, expected in [('2026-12-03T11:59+00:00', False),
                               ('2026-12-03T12:00+00:00', True),
                               ('2026-07-02T11:00+00:00', True),
                               ('2026-07-02T19:00+00:00', False)]:
            self.assertEqual(monitor.scheduled(datetime.datetime.fromisoformat(date).astimezone(zone)), expected)

    def test_error_loading_and_empty_pages_are_unhealthy(self):
        self.assertTrue(monitor.page_healthy({'ready': 'complete', 'url': 'https://example.test/kiosk'}))
        for value in [{}, {'ready': 'loading', 'url': 'https://example.test'},
                      {'ready': 'complete', 'url': 'chrome-error://chromewebdata/'},
                      {'ready': 'complete', 'url': 'https://example.test', 'error': True},
                      {'ready': 'complete', 'url': 'about:blank'}]:
            self.assertFalse(monitor.page_healthy(value))

    def test_private_pipe_navigation_and_renderer_check(self):
        # Exercise the actual bash FD mapping and NUL-framed protocol, without
        # opening a port or contacting a provider. The fake browser has FD 3/4.
        fake = '''import os,json
buffer=b''
while True:
    chunk=os.read(3,65536)
    if not chunk: break
    buffer+=chunk
    while b'\\0' in buffer:
        raw,buffer=buffer.split(b'\\0',1)
        req=json.loads(raw)
        result={}
        if req['method']=='Target.getTargets': result={'targetInfos':[{'type':'page','targetId':'page'}]}
        if req['method']=='Target.attachToTarget': result={'sessionId':'session'}
        if req['method']=='Page.navigate':
            assert req['params']['url']=='https://example.test/?code=PRIVATE_TEST'
            assert req['sessionId']=='session'
        if req['method']=='Runtime.evaluate': result={'result':{'value':{'ready':'complete','url':'https://example.test'}}}
        os.write(4,json.dumps({'id':req['id'],'result':result}).encode()+b'\\0')
'''
        real_popen = subprocess.Popen
        with tempfile.TemporaryDirectory() as directory:
            script = Path(directory) / 'fake.py'
            script.write_text(fake)

            def launch(command, **kwargs):
                self.assertNotIn('PRIVATE_TEST', ' '.join(command))
                index = command.index('/snap/bin/chromium')
                command = command[:index] + [sys.executable, str(script)]
                return real_popen(command, **kwargs)

            with patch.object(monitor.subprocess, 'Popen', side_effect=launch):
                browser = monitor.Browser('https://example.test/?code=PRIVATE_TEST')
                try:
                    self.assertTrue(browser.healthy())
                    with patch.object(monitor.select, 'select', return_value=([], [], [])):
                        with self.assertRaises(TimeoutError):
                            browser.healthy()
                    # EOF is a failure, even while the process is still running.
                    import os
                    os.close(browser.writer)
                    browser.writer = None
                    with self.assertRaises((TypeError, RuntimeError, OSError)):
                        browser.healthy()
                finally:
                    browser.close()
                self.assertIsNotNone(browser.process.poll())

    def test_screen_power_failure_is_reported(self):
        with patch.object(monitor.subprocess, 'run', side_effect=subprocess.TimeoutExpired('xset', 5)):
            self.assertFalse(monitor.display(False))

    def run_supervisor(self, start, seconds, healthy):
        clock = [0]
        handlers, starts, closes, power = {}, [], [], []

        class ClockDate(datetime.datetime):
            @classmethod
            def now(cls, zone):
                return start + datetime.timedelta(seconds=clock[0])

        class FakeBrowser:
            def __init__(self, url):
                starts.append(clock[0])

            def healthy(self):
                return healthy

            def close(self):
                closes.append(clock[0])

        def sleep(duration):
            clock[0] += duration
            if clock[0] >= seconds:
                handlers[monitor.signal.SIGTERM]()

        with tempfile.TemporaryDirectory() as directory, \
                patch.object(monitor.Path, 'home', return_value=Path(directory)), \
                patch.object(monitor.Path, 'read_text', return_value='https://example.test'), \
                patch.object(monitor.datetime, 'datetime', ClockDate), \
                patch.object(monitor.time, 'monotonic', side_effect=lambda: clock[0]), \
                patch.object(monitor.time, 'sleep', side_effect=sleep), \
                patch.object(monitor.signal, 'signal', side_effect=lambda key, fn: handlers.update({key: fn})), \
                patch.object(monitor, 'display', side_effect=lambda on: power.append(on) or True), \
                patch.object(monitor, 'Browser', FakeBrowser), \
                patch.object(monitor, 'log'):
            monitor.main()
        return starts, closes, power

    def test_failed_page_recovers_with_grace_and_capped_backoff(self):
        starts, closes, _ = self.run_supervisor(datetime.datetime(2026, 12, 3, 8), 3600, False)
        self.assertEqual(starts[:4], [0, 120, 240, 390])
        self.assertTrue(all(b - a >= 90 for a, b in zip(starts, closes)))
        self.assertTrue(all(b - a <= 390 for a, b in zip(starts, starts[1:])))
        self.assertLess(len(starts), 15)

    def test_healthy_session_stops_at_three_and_stays_off(self):
        starts, closes, power = self.run_supervisor(datetime.datetime(2026, 12, 3, 14, 58), 600, True)
        self.assertEqual(starts, [0])
        self.assertEqual(closes, [120])
        self.assertEqual(power[0], True)
        self.assertTrue(all(value is False for value in power[1:]))

    def test_boot_outside_hours_then_wakes_at_seven(self):
        starts, _, power = self.run_supervisor(datetime.datetime(2026, 12, 7, 6, 59), 180, True)
        self.assertEqual(starts, [60])
        self.assertEqual(power, [False, False, True])


if __name__ == '__main__':
    unittest.main()
