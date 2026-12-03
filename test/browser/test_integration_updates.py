"""Real maintenance controls with fake transports; no physical update commands."""
import unittest
import test_workspaces as workspaces


class IntegrationUpdateBrowserTests(unittest.TestCase):
    setUpClass = classmethod(workspaces.WorkspaceBrowserTests.setUpClass.__func__)
    tearDownClass = classmethod(workspaces.WorkspaceBrowserTests.tearDownClass.__func__)
    page = workspaces.WorkspaceBrowserTests.page
    evidence = workspaces.WorkspaceBrowserTests.evidence

    def open_panel(self, width=1440, playback_health=None, builds=None):
        state = {"ok": True, "policy": {"musicAssistant": False, "recoverMusicAssistant": False, "apollo": []},
                 "window": {"start": "02:00", "end": "04:00"}, "busy": False, "outputs": [{"id": "speaker", "name": "Test speaker"}],
                 "devices": [{"id": "test-apollo", "name": "Test Apollo", "online": True, "version": "26.9.21.1",
                              "candidate": {"available": True, "latestVersion": "26.10.30.1"}, "playbackHealth": playback_health}],
                 "catalog": {"musicAssistant": {"available": True, "currentVersion": "2.10.8", "latestVersion": "2.10.9"}, "apollo": {"version": "26.10.30.1"}}}
        requests = []
        if builds:
            state['catalog']['musicAssistant'].update(builds)
        def transport(route, target):
            if target.startswith('/api/v1/admin/music-maintenance'):
                if route.request.method == 'PUT':
                    requests.append(route.request.post_data_json)
                    state['policy'] = dict(route.request.post_data_json)
                    state['devices'][0]['playbackHealth'] = {'state': 'ready', 'message': 'Physical playback monitoring is active.'}
                    state['policy']['outputBindings'] = {key: {'playerId': value} for key, value in state['policy'].get('playbackOutputs', {}).items() if value}
                if target.endswith('/install'):
                    requests.append(route.request.post_data_json)
                    route.fulfill(status=409, json={'ok': False, 'error': 'Playback is active; wait until idle.'})
                else:
                    route.fulfill(json=state)
                return True
            return False
        page, errors = self.page('/controller/', width, transport=transport)
        page.wait_for_function("window.AUTH_STATUS?.user?.role === 'admin'")
        page.evaluate("showPage('esphome')")
        panel = page.locator('#esphome details').filter(has=page.locator('summary', has_text='Updates & recovery'))
        panel.locator('summary').click()
        panel.get_by_text('Music Assistant 2.10.8;', exact=False).wait_for()
        return page, errors, panel, requests

    def test_exact_build_draft_and_explicit_snapshot_confirmation_survive_poll(self):
        catalog = {'builds': [{'version': '2.11.0b14', 'channel': 'beta', 'requiresRestore': False},
                              {'version': '2.10.9', 'channel': 'stable', 'requiresRestore': True, 'restorePoints': ['123']},
                              {'version': '2.9.13', 'channel': 'stable', 'requiresRestore': True, 'restorePoints': []}],
                   'restorePoints': [{'id': '123', 'version': '2.10.8', 'createdAt': 1700000000000}]}
        page, errors, panel, requests = self.open_panel(390, builds=catalog)
        build = panel.get_by_label('Music Assistant build', exact=True)
        deploy = panel.get_by_role('button', name='Deploy selected Music Assistant build', exact=True)
        build.select_option('2.9.13')
        self.assertTrue(deploy.is_disabled())
        panel.get_by_text('No compatible restore point', exact=False).wait_for()
        build.select_option('2.10.9')
        self.assertTrue(deploy.is_disabled())
        panel.get_by_label('Restore saved Music Assistant data from', exact=True).select_option('123')
        panel.get_by_role('button', name='Check stable updates', exact=True).click()
        panel.get_by_text('Stable release check requested.', exact=True).wait_for()
        self.assertEqual(build.input_value(), '2.10.9')
        self.assertEqual(panel.get_by_label('Restore saved Music Assistant data from', exact=True).input_value(), '123')
        page.remove_listener('dialog', page._fixture_dialog_handler)
        prompts = []
        def accept(dialog):
            prompts.append(dialog.message)
            dialog.accept()
        page.once('dialog', accept)
        deploy.click()
        panel.get_by_text('Playback is active; wait until idle.', exact=True).wait_for()
        self.assertIn('Changes after that restore point will be reverted.', prompts[0])
        self.assertEqual(requests[-1], {'kind': 'musicAssistant', 'deviceId': None, 'version': '2.10.9',
                                      'restorePoint': '123', 'confirmRestore': 'RESTORE_MUSIC_ASSISTANT_SNAPSHOT'})
        build.select_option('2.11.0b14')
        self.assertTrue(deploy.is_enabled())
        self.assertFalse(panel.get_by_label('Restore saved Music Assistant data from', exact=True).is_visible())
        self.evidence(page, errors, 'music-build-selector-mobile')

    def test_stale_monitoring_warning_survives_poll_and_clears_only_after_relink(self):
        warning = 'Playback monitoring needs relinking. Check stable updates, select the correct playback health output and save the maintenance policy.'
        page, errors, panel, requests = self.open_panel(playback_health={'state': 'relink-required', 'message': warning})
        panel.get_by_text(warning, exact=True).wait_for()
        panel.get_by_label('Playback health output for Test Apollo').select_option('speaker')
        panel.get_by_role('button', name='Check stable updates', exact=True).click()
        panel.get_by_text('Stable release check requested.', exact=True).wait_for()
        self.assertTrue(panel.get_by_text(warning, exact=True).is_visible())
        panel.get_by_role('button', name='Save maintenance policy', exact=True).click()
        panel.get_by_text('Physical playback monitoring is active.', exact=True).wait_for()
        self.assertEqual(requests[-1]['playbackOutputs'], {'test-apollo': 'speaker'})
        self.assertFalse(panel.get_by_text(warning, exact=True).count())
        self.evidence(page, errors, 'music-monitoring-relinked')

    def test_policy_draft_survives_refresh_and_saves_selected_device(self):
        page, errors, panel, requests = self.open_panel(390)
        panel.get_by_label('Automatically update Music Assistant to stable releases').check()
        panel.get_by_label('Automatically update Test Apollo').check()
        panel.get_by_label('Playback health output for Test Apollo').select_option('speaker')
        panel.get_by_role('button', name='Check stable updates', exact=True).click()
        page.wait_for_function("[...document.querySelectorAll('#esphome details p')].some(p=>p.textContent.includes('Stable release check requested.'))")
        self.assertTrue(panel.get_by_label('Automatically update Test Apollo').is_checked())
        panel.get_by_role('button', name='Save maintenance policy', exact=True).click()
        page.wait_for_function("[...document.querySelectorAll('#esphome details p')].some(p=>p.textContent==='Maintenance policy saved.')")
        self.assertEqual(requests[-1], {'musicAssistant': True, 'recoverMusicAssistant': False, 'apollo': ['test-apollo'], 'playbackOutputs': {'test-apollo': 'speaker'}})
        self.assertEqual(panel.get_by_label('Playback health output for Test Apollo').input_value(), 'speaker')
        self.evidence(page, errors, 'integration-maintenance-mobile')

    def test_update_error_survives_poll_and_non_admin_controls_are_hidden(self):
        page, errors, panel, requests = self.open_panel()
        page.remove_listener('dialog', page._fixture_dialog_handler)
        page.once('dialog', lambda dialog: dialog.accept())
        panel.get_by_role('button', name='Update firmware now', exact=True).click()
        panel.get_by_text('Playback is active; wait until idle.', exact=True).wait_for()
        self.assertEqual(requests[-1], {'kind': 'apollo', 'deviceId': 'test-apollo', 'version': '26.10.30.1'})
        panel.locator('summary').click()
        with page.expect_response('**/api/v1/admin/music-maintenance'):
            panel.locator('summary').click()
        panel.get_by_text('Playback is active; wait until idle.', exact=True).wait_for()
        self.evidence(page, errors, 'integration-maintenance-desktop')
        page.evaluate("AUTH_STATUS.user.role='viewer'; AUTH_STATUS.user.capabilities=[]; dispatchEvent(new Event('roomgoblin:authchange'))")
        self.assertFalse(panel.is_visible())

    def test_healthy_poll_clears_transient_gateway_warning_without_losing_draft(self):
        page, errors, panel, requests = self.open_panel()
        panel.get_by_label('Automatically update Test Apollo').check()
        endpoint = '**/api/v1/admin/music-maintenance'
        page.route(endpoint, lambda route: route.fulfill(status=502, body='Bad gateway'))
        panel.locator('summary').click()
        panel.locator('summary').click()
        panel.get_by_text('Connection check failed: HTTP 502. Retrying…', exact=True).wait_for()
        page.unroute(endpoint)
        panel.locator('summary').click()
        with page.expect_response(endpoint):
            panel.locator('summary').click()
        page.wait_for_function("!document.querySelector('#esphome details [role=status]').textContent.includes('502')")
        self.assertTrue(panel.get_by_label('Automatically update Test Apollo').is_checked())
        self.assertFalse(errors, errors)


if __name__ == '__main__':
    unittest.main()
