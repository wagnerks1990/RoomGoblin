"""Independent overlay timing on the real shared scene and receiver renderer."""
import unittest
import test_display as display
from test_media_reconnect import MEDIA

class DisplayOverlayBrowserTests(unittest.TestCase):
    setUpClass=classmethod(display.DisplayBrowserTests.setUpClass.__func__)
    tearDownClass=classmethod(display.DisplayBrowserTests.tearDownClass.__func__)
    page=display.DisplayBrowserTests.page
    settle=display.DisplayBrowserTests.settle
    command=display.DisplayBrowserTests.command
    replay=display.DisplayBrowserTests.replay
    def open_renderer(self,page):
        page.add_init_script(MEDIA)
        display.DisplayBrowserTests.open_renderer(self,page)

    def row(self,id,widget,visibility=None):
        return {'id':id,'expiresAt':display.NOW+3600000,'visibility':visibility,'scene':{'transparent':True,'data':{'startAt':display.NOW,'endAt':display.NOW+600000,'periodName':'Period 7'},'layers':[{'id':id,'type':'widget' if widget!='text' else 'text','widget':widget,'text':'<b>Announcement</b>','fontFamily':'mono','backplate':True,'fill':'#123456','radius':12,'effect':'bounce','x':5,'y':5,'w':60,'h':12}]}}

    def test_independent_absolute_visibility_and_deadlines_preserve_video(self):
        page=self.page();page.clock.install();page.evaluate("Date.now=()=>window.__now")
        self.command(page,'display.video',{'url':'/media/fixture.webm','sessionId':'underlying','autoplay':False})
        page.evaluate("window.beforeVideo=document.querySelector('#media video');beforeVideo.currentTime=42")
        rows=[self.row('countdown','countdown'),self.row('countup','timer'),self.row('notice','text',{'anchorAt':display.NOW,'delaySeconds':0,'durationSeconds':5,'repeatEverySeconds':300})]
        self.command(page,'display.layers',{'layers':rows})
        self.assertEqual(page.locator('#sceneShared > div').count(),3)
        self.assertIn('10:00',page.locator('[data-layer-id=countdown]').inner_text())
        page.evaluate('window.__now+=7000');page.clock.run_for(1000)
        self.assertTrue(page.locator('#sceneShared > div').nth(2).evaluate('(e)=>e.hidden'))
        self.assertIn('00:07',page.locator('[data-layer-id=countup]').inner_text())
        self.assertIn('09:53',page.locator('[data-layer-id=countdown]').inner_text())
        self.replay(page,{'media':{'type':'video','url':'/media/fixture.webm','sessionId':'underlying','autoplay':False},'layers':rows})
        self.assertTrue(page.locator('#sceneShared > div').nth(2).evaluate('(e)=>e.hidden'))
        page.evaluate('window.__now+=293000');page.clock.run_for(1000)
        self.assertFalse(page.locator('#sceneShared > div').nth(2).evaluate('(e)=>e.hidden'))
        self.assertEqual(page.locator('[data-layer-id=notice]').inner_text(),'<b>Announcement</b>')
        self.assertTrue(page.evaluate("beforeVideo===document.querySelector('#media video')&&beforeVideo.currentTime===42"))
        self.command(page,'display.clear',{})
        page.clock.run_for(2000)
        self.assertEqual(page.locator('#sceneShared > div').count(),0)
        self.assertFalse(self.errors)

    def test_period_font_family_reduced_motion_and_combined_cap(self):
        page=self.page();page.emulate_media(reduced_motion='reduce')
        rows=[self.row('period'+str(i),'period') for i in range(28)]
        self.command(page,'display.layers',{'layers':rows})
        self.assertEqual(page.locator('#sceneShared > div').count(),28)
        first=page.locator('[data-layer-id=period0]')
        self.assertEqual(first.inner_text(),'Period 7')
        self.assertEqual(first.evaluate('(e)=>getComputedStyle(e).backgroundColor'),'rgb(18, 52, 86)')
        self.assertEqual(first.evaluate('(e)=>getComputedStyle(e).borderRadius'),'12px')
        self.assertEqual(first.get_attribute('data-effect'),'none')
        self.assertIn('Courier',first.locator('.rg-scene-content').evaluate('(e)=>getComputedStyle(e).fontFamily'))
        self.assertFalse(self.errors)

    def test_exit_animation_uses_window_deadline_and_releases_on_clear(self):
        page=self.page();page.clock.install();page.evaluate("Date.now=()=>window.__now")
        row=self.row('exit','text',{'anchorAt':display.NOW,'delaySeconds':0,'durationSeconds':10,'repeatEverySeconds':300,'exitTransition':'fade'})
        row['scene']['durationMs']=1000
        self.command(page,'display.layers',{'layers':[row]})
        host=page.locator('#sceneShared > div')
        self.assertEqual(host.get_attribute('data-exit-transition'),'fade')
        timing=host.evaluate('(e)=>e.getAnimations().find(a=>a.effect.getTiming().fill==="forwards").effect.getTiming()')
        self.assertEqual(timing['delay'],9000)
        self.assertEqual(timing['duration'],1000)
        page.evaluate("window.exitHost=document.querySelector('#sceneShared > div')")
        self.command(page,'display.clear',{})
        self.assertEqual(page.evaluate('exitHost.getAnimations().length'),0)
        page.emulate_media(reduced_motion='reduce')
        self.command(page,'display.layers',{'layers':[row]})
        self.assertIsNone(page.locator('#sceneShared > div').get_attribute('data-exit-transition'))
        self.assertEqual(page.locator('#sceneShared > div').evaluate('(e)=>e.getAnimations().length'),0)
        self.assertFalse(self.errors)
