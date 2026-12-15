"""Real Chromium decoded-video collection transitions using synthetic WebM bytes."""
import base64
import unittest
import test_display as display

class VideoCollectionBrowserTests(unittest.TestCase):
    setUpClass = classmethod(display.DisplayBrowserTests.setUpClass.__func__)
    tearDownClass = classmethod(display.DisplayBrowserTests.tearDownClass.__func__)
    page = display.DisplayBrowserTests.page
    open_renderer = display.DisplayBrowserTests.open_renderer
    replay = display.DisplayBrowserTests.replay
    command = display.DisplayBrowserTests.command
    settle = display.DisplayBrowserTests.settle

    def test_natural_end_advances_loops_and_pause_remains_stable(self):
        page = self.page()
        encoded = page.evaluate('''async () => {
          const c=document.createElement('canvas');c.width=64;c.height=64;
          const stream=c.captureStream(10),r=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp8'}),chunks=[];
          r.ondataavailable=e=>chunks.push(e.data);const done=new Promise(resolve=>r.onstop=resolve);
          r.start();let n=0;const timer=setInterval(()=>{c.getContext('2d').fillStyle=++n%2?'red':'blue';c.getContext('2d').fillRect(0,0,64,64)},50);
          await new Promise(resolve=>setTimeout(resolve,700));r.stop();await done;clearInterval(timer);stream.getTracks().forEach(t=>t.stop());
          const bytes=new Uint8Array(await new Blob(chunks).arrayBuffer());return btoa(String.fromCharCode(...bytes));
        }''')
        clip = base64.b64decode(encoded)
        page.route('**/media/*.webm*',lambda route:route.fulfill(content_type='video/webm',body=clip))
        media={'type':'video','url':'/media/one.webm','videos':['/media/one.webm','/media/two.webm'],'sessionId':'browser-collection','autoplay':False,'muted':True,'playEntireVideo':True,'collectionLoop':True}
        self.replay(page, {'media':media})
        page.wait_for_function("document.querySelector('#media video').readyState>=2")
        self.assertTrue(page.locator('#media video').evaluate('(v)=>v.paused'))
        self.command(page,'display.media.control',{'action':'play'})
        page.wait_for_function("document.querySelector('#media video').src.includes('two.webm')")
        self.replay(page, {'media':media})
        page.wait_for_function("document.querySelector('#media video').src.includes('one.webm')")
        self.command(page,'display.media.control',{'action':'pause'})
        paused=page.locator('#media video').evaluate('(v)=>({src:v.src,time:v.currentTime})')
        page.wait_for_timeout(1000)
        self.assertEqual(page.locator('#media video').evaluate('(v)=>v.src'),paused['src'])
        self.assertAlmostEqual(page.locator('#media video').evaluate('(v)=>v.currentTime'),paused['time'],delta=.1)
        self.assertFalse(self.errors)
