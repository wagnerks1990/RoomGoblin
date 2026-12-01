"""Real Edge/WebGL/relay smoke test. Requires Python Playwright and installed Edge.
Usage: py -3.11 test/kart-browser.py PATH_TO_BUILT_SOURCE REPORT_DIRECTORY
All identities, grades, teacher actions and servers here are synthetic and loopback only.
"""
from pathlib import Path
import subprocess, json, sys, time, urllib.request
from playwright.sync_api import sync_playwright

repo = Path(__file__).resolve().parent.parent
source, reports = map(Path, sys.argv[1:3])
reports.mkdir(parents=True, exist_ok=True)
server = subprocess.Popen(['node', str(repo/'test/helpers/kart-browser-server.cjs'), str(source.resolve())], cwd=repo, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
base = json.loads(server.stdout.readline())['url']
results, errors = [], []
MOCK = """window.store={'cmi.core.student_id':'ID','cmi.core.student_name':'NAME'};window.calls=[];window.API={LMSInitialize:()=> 'true',LMSGetValue:k=>store[k]||'',LMSSetValue:(k,v)=>{calls.push([k,v]);store[k]=v;return 'true'},LMSCommit:()=> 'true',LMSFinish:()=> 'true'};"""
def qa(path, post=False):
    req = urllib.request.Request(base+'/qa/'+path, data=b'{}' if post else None, headers={'x-kart-qa':'1'})
    return json.load(urllib.request.urlopen(req))
try:
 with sync_playwright() as pw:
  browser = pw.chromium.launch(channel='msedge', headless=True, args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
  preview=browser.new_context();p=preview.new_page();p.route('**/kart-config.js',lambda route:route.fulfill(status=200,content_type='application/javascript',body='window.ROOMGOBLIN_KART=null;'))
  p.goto(base);p.locator('#multiplayer').click();assert 'requires a RoomGoblin connection file' in p.locator('#lms-status').inner_text();assert qa('state')['participants']==0
  p.locator('#kart-solo').click();p.wait_for_function("document.querySelector('#game').contentWindow.__game",timeout=90000);preview.close()
  results.append({'test':'Unconfigured template explains setup and supports solo with zero participant registrations','passed':True})
  pages=[]
  for index in range(4):
   ctx=browser.new_context(viewport={'width':1200,'height':950})
   page=ctx.new_page();page.on('pageerror',lambda e: errors.append(str(e)))
   page.add_init_script(MOCK.replace('ID','synthetic-'+str(index)).replace('NAME','Driver'+str(index)+' PrivateLast'))
   page.goto(base)
   assert page.locator('input[name=answer]').count()==0
   page.locator('#multiplayer').click();pages.append(page)
  deadline=time.monotonic()+90
  while time.monotonic()<deadline:
   if len((qa('state')['events'][0]['heat'] or {}).get('seats',[]))==4:break
   time.sleep(.1)
  assert len(qa('state')['events'][0]['heat']['seats'])==4
  results.append({'test':'Four game-only clients automatically enroll and create/join a heat without teacher start','passed':True})
  for page in pages:
   page.wait_for_function("document.querySelector('#game').contentWindow.__game?.state==='race'",timeout=90000)
   frame=page.frames[1]
   assert frame.evaluate('__game.karts.length')==4
   assert frame.evaluate('__game.karts.filter(k=>k.remote).length')==3
  results.append({'test':'Four real WebGL clients complete the RoomGoblin ready/start handshake','passed':True})
  p=pages[0];frame=p.frames[1];before=frame.evaluate('__game.player.s')
  frame.evaluate('__game.keys.KeyW=true');p.wait_for_timeout(4000);frame.evaluate('__game.keys.KeyW=false')
  assert abs(frame.evaluate('__game.player.s')-before)>1
  remote=pages[1].frames[1].evaluate('__game.karts.find(k=>k.remote).poses.length')
  assert remote>0
  results.append({'test':'Keyboard driving moves the local kart and live poses reach the other browser','passed':True})
  for p in pages:
   assert p.evaluate("!calls.some(([key])=>key.includes('score')||key==='cmi.core.lesson_status'||key.includes('interactions'))")
   assert p.evaluate("JSON.parse(store['cmi.suspend_data']).kart.participantToken.length")==64
   assert p.evaluate("store['cmi.suspend_data'].length")<4096
  results.append({'test':'Private credentials fit SCORM suspend data; no questions, grades or completion writes','passed':True})
  pages[0].screenshot(path=str(reports/'four-player-race.png'))
  previous=qa('state')['events'][0]['heat']['id']
  next_ctx=browser.new_context(viewport={'width':1200,'height':950});next_page=next_ctx.new_page()
  next_page.add_init_script(MOCK.replace('ID','queued-driver').replace('NAME','Queued PrivateLast'))
  next_page.goto(base);next_page.locator('#multiplayer').click()
  next_page.wait_for_function("document.querySelector('#kart-board').innerText.includes('Queued for the next heat')",timeout=90000)
  assert qa('state')['events'][0]['queued']==1
  for p in pages[:3]:p.locator('#kart-solo').click()
  deadline=time.monotonic()+15
  while time.monotonic()<deadline:
   e=qa('state')['events'][0]
   if e['heat']['id']!=previous and e['queued']==0:break
   time.sleep(.1)
  assert e['heat']['id']!=previous and e['queued']==0
  results.append({'test':'Fifth real browser queues for the full grid and rotates into a new heat after disconnects','passed':True})
  pages[0].locator('#kart-solo').click()
  pages[0].wait_for_function("!RoomGoblinKart.active && document.querySelector('#game').contentWindow.__game && !new URL(document.querySelector('#game').contentWindow.location.href).searchParams.has('players')",timeout=90000)
  assert pages[0].evaluate("!calls.some(([key])=>key.includes('score'))")
  results.append({'test':'Student can leave multiplayer and immediately return to solo without grade changes','passed':True})
  browser.close()
except Exception as error:
 try:
  for i,p in enumerate(pages):
   p.screenshot(path=str(reports/('failure-'+str(i)+'.png')))
  print(json.dumps({'heat':qa('state'),'pages':[p.evaluate("({status:document.querySelector('#kart-board').innerText,active:RoomGoblinKart.active,game:document.querySelector('#game').contentWindow.__game?.state,paused:document.querySelector('#game').contentWindow.KartPauseDiagnostics?.()})") for p in pages]}))
 except Exception: pass
 results.append({'test':'Browser integration','passed':False,'error':str(error)})
 raise
finally:
 server.terminate();server.wait(timeout=10)
 report={'passed':sum(r['passed'] for r in results),'failed':sum(not r['passed'] for r in results),'skipped':0,'tests':results,'browserErrors':errors}
 (reports/'browser-integration.json').write_text(json.dumps(report,indent=2))
 print(json.dumps(report))
 if errors:sys.exit(1)
