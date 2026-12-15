"""Real Chromium decoded-video collection transitions using synthetic WebM bytes."""
import base64
import unittest
import socket
import subprocess
import tempfile
import time
import urllib.request
import json
from urllib.parse import urlparse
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
        self.exercise_collection(False)

    def test_each_collection_video_can_fallback_when_media_plane_is_unavailable(self):
        self.exercise_collection(True)

    def exercise_collection(self, fail_media_plane):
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
        self.synthetic_clip=clip
        requests=[]
        def media_route(route):
            requests.append(route.request.url)
            if fail_media_plane and urlparse(route.request.url).port==3020:
                route.abort()
            else:
                route.fulfill(content_type='video/webm',body=clip)
        page.route('**/media/*.webm*',media_route)
        media={'type':'video','url':'/media/one.webm','videos':['/media/one.webm','/media/two.webm','/media/three.webm'],'sessionId':'browser-collection','autoplay':False,'muted':True,'playEntireVideo':True,'collectionLoop':True}
        self.replay(page, {'media':media})
        page.wait_for_function("() => document.querySelector('#media video').readyState>=2")
        self.assertTrue(page.locator('#media video').evaluate('(v)=>v.paused'))
        self.command(page,'display.media.control',{'action':'play'})
        page.wait_for_function("() => document.querySelector('#media video').src.includes('two.webm')")
        page.wait_for_function("() => document.querySelector('#media video').readyState>=2 && !document.querySelector('#media video').paused")
        if fail_media_plane:
            self.assertTrue(any('31337/media/two.webm' in url for url in requests))
        self.replay(page, {'media':media})
        page.wait_for_function("() => document.querySelector('#media video').src.includes('three.webm') && document.querySelector('#media video').readyState>=2 && !document.querySelector('#media video').paused")
        page.wait_for_function("() => document.querySelector('#media video').src.includes('one.webm') && document.querySelector('#media video').readyState>=2 && !document.querySelector('#media video').paused")
        if fail_media_plane:
            self.assertTrue(any('31337/media/three.webm' in url for url in requests))
            self.assertGreaterEqual(sum('31337/media/one.webm' in url for url in requests),2)
        self.command(page,'display.media.control',{'action':'pause'})
        paused=page.locator('#media video').evaluate('(v)=>({src:v.src,time:v.currentTime})')
        page.wait_for_timeout(1000)
        self.assertEqual(page.locator('#media video').evaluate('(v)=>v.src'),paused['src'])
        self.assertAlmostEqual(page.locator('#media video').evaluate('(v)=>v.currentTime'),paused['time'],delta=.1)
        self.assertFalse(self.errors)

    def test_full_application_dispatch_and_signed_media_advance(self):
        self.exercise_collection(False)
        with tempfile.TemporaryDirectory(prefix='rg-video-full-') as root:
            media=display.Path(root)/'media';media.mkdir()
            for name in ['one.webm','two.webm','three.webm']:(media/name).write_bytes(self.synthetic_clip)
            with socket.socket() as sock:
                sock.bind(('127.0.0.1',0));port=sock.getsockname()[1]
            log=tempfile.TemporaryFile();self.addCleanup(log.close)
            child=subprocess.Popen(['node',str(display.ROOT/'test/helpers/video-collection-server.cjs'),root,str(port)],cwd=display.ROOT,stdout=log,stderr=log)
            def stop_child():
                if child.poll() is None:child.terminate();child.wait(timeout=15)
            self.addCleanup(stop_child)
            base='http://127.0.0.1:'+str(port)
            for _ in range(100):
                try:
                    with urllib.request.urlopen(base+'/health',timeout=1):pass
                    break
                except Exception:
                    if child.poll() is not None:
                        log.seek(0);self.fail(log.read().decode())
                    time.sleep(.1)
            context=self.browser.new_context();self.addCleanup(context.close)
            page=context.new_page();page.route('**/display/sendspin.bundle.js',lambda route:route.fulfill(content_type='text/javascript',body='export class SendspinPlayer {}'));errors=[];page.on('pageerror',lambda error:errors.append(str(error)))
            # Exercise the real application HTTP, signing and WebSocket paths.
            # Only the optional media-plane endpoint is unavailable in this fixture.
            page.add_init_script("window.receivedCollection=null;const WS=WebSocket;window.WebSocket=class extends WS{constructor(...a){super(...a);this.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.type==='command'&&m.command.type==='display.video')window.receivedCollection=m.command.payload})}}")
            page.goto(base+'/display/tv7')
            try:
                page.wait_for_function("() => document.getElementById('badge').textContent.includes('connected')",timeout=10000)
            except Exception:
                log.seek(0);print('FULL SERVER',log.read().decode(),errors,page.url,page.content()[:1000]);raise
            body={'name':'Synthetic collection','time':'10:00','enabled':True,'targets':['tv7'],'actionSequence':[{'action':'display.media','targets':['tv7'],'executionMode':'once','payload':{'videos':['one.webm','two.webm','three.webm'],'autoplay':True,'muted':True,'collectionLoop':True,'playEntireVideo':True}}]}
            req=urllib.request.Request(base+'/api/v1/automations/draft/run',data=json.dumps(body).encode(),headers={'Content-Type':'application/json','Cookie':'classroom_hub_session='+json.loads((display.Path(root)/'fixture-session.json').read_text())['token']})
            with urllib.request.urlopen(req) as response:self.assertEqual(response.status,200)
            page.wait_for_function("() => window.receivedCollection?.videos.length===3")
            self.assertTrue(page.evaluate('window.receivedCollection.collectionLoop'))
            page.wait_for_function("() => document.querySelector('#media video')?.src.includes('two.webm') && document.querySelector('#media video').readyState>=2 && !document.querySelector('#media video').paused")
            self.assertIn('access_token=',page.locator('#media video').evaluate('(v)=>v.src'))
            page.wait_for_function("() => document.querySelector('#media video')?.src.includes('three.webm') && document.querySelector('#media video').readyState>=2")
            page.wait_for_function("() => document.querySelector('#media video')?.src.includes('one.webm') && document.querySelector('#media video').readyState>=2")
            self.assertFalse(errors)
            child.terminate();child.wait(timeout=15)
