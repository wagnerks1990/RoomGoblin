"""Anonymous live game and cross-origin receiver sandbox, using real WebGL graphics and synthetic private-relay drivers.
Usage: py -3.11 test/kart-public-browser.py BUILT_GAME_SOURCE REPORT_DIRECTORY
All accounts, races and receiver requests are isolated loopback fixtures.
"""
from pathlib import Path
import subprocess,sys,json,time
from playwright.sync_api import sync_playwright

repo=Path(__file__).resolve().parent.parent
source,reports=map(Path,sys.argv[1:3]);reports.mkdir(parents=True,exist_ok=True)
process=subprocess.Popen(['node',str(repo/'test/helpers/kart-browser-server.cjs'),str(source.resolve()),'2','synthetic-drivers'],cwd=repo,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
info=json.loads(process.stdout.readline());results=[];errors=[]
def wait(frame,expression,timeout=90000):
 for _ in range(timeout//200):
  if frame.evaluate('() => ('+expression+')'):return
  time.sleep(.2)
 raise AssertionError('Browser state did not become ready: '+expression)
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(channel='msedge',headless=True,args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
  operator=browser.new_context();assert operator.request.post(info['teacherUrl']+'/api/v1/auth/login',data={'username':'teacher-test','password':'synthetic-test-password'}).status==200
  publish=info['teacherUrl']+'/api/v1/learning/teacher/activities/'+info['activityId']+'/kart/events/'+info['eventId']+'/leaderboard'
  assert operator.request.put(publish,data={'enabled':True},headers={'X-RoomGoblin-Learning':'1'}).status==200
  guest=browser.new_context(viewport={'width':1920,'height':1080});p=guest.new_page();p.on('pageerror',lambda e:errors.append(str(e)))
  url=info['teacherUrl']+'/mariokart/leaderboard?event='+info['eventId']+'&view=live&display=1'
  p.goto(url)
  wait(p,"document.querySelector('#live-game').contentWindow.__game?.karts?.length===2")
  game=p.frames[-1];wait(game,'__game.karts.every(k=>k.remote && !k.isPlayer)')
  assert not any(c['name']=='classroom_hub_session' for c in guest.cookies())
  before=game.evaluate('() => __game.karts.map(k=>k.s)');p.wait_for_timeout(2500)
  after=game.evaluate('() => __game.karts.map(k=>k.s)');assert any(abs(a-b)>1 for a,b in zip(after,before))
  assert p.evaluate('() => document.documentElement.scrollHeight<=innerHeight')
  p.screenshot(path=str(reports/'anonymous-live-board.png'),full_page=True)
  results.append('Anonymous WebGL viewer displays moving private-relay poses without login')
  assert game.evaluate('() => __game.views.length')==1
  results.append('TV viewer renders one full-size camera while tracking both remote racers')
  failed={'live':True,'board':True};watch_loads=[]
  p.on('framenavigated',lambda frame:watch_loads.append(frame.url) if '/leaderboard/watch?' in frame.url else None)
  def intermittent(route):
   key='live' if route.request.url.endswith('/live') else 'board'
   if failed[key]:route.fulfill(status=503,json={'error':'Synthetic temporary outage'})
   else:route.continue_()
  p.route('**/api/v1/mariokart/leaderboard/*',intermittent)
  p.route('**/api/v1/mariokart/leaderboard/*/live',intermittent)
  p.wait_for_timeout(18000)
  assert game.evaluate('() => !!window.__game')
  assert not watch_loads
  failed.update(live=False,board=False)
  before=game.evaluate('() => __game.karts.map(k=>k.s)')
  p.get_by_text('Connected · updated',exact=False).wait_for(timeout=20000)
  wait(game,'!document.body.innerText.includes("Live race reconnecting")',timeout=20000)
  p.wait_for_timeout(1500)
  after=game.evaluate('() => __game.karts.map(k=>k.s)')
  assert any(abs(a-b)>1 for a,b in zip(after,before))
  assert not watch_loads
  results.append('Transient live/standings failures recover in the same iframe without asset reloads')
  p.close()
  embedded=guest.new_page();embedded.on('pageerror',lambda e:errors.append(str(e)));embedded.goto(info['url']+'/qa/receiver')
  wait(embedded,"document.querySelector('#screen').contentWindow!==null")
  for _ in range(300):
   frames=[f for f in embedded.frames if '/leaderboard/watch?' in f.url]
   if frames:
    try:
     if frames[0].evaluate('!!window.__game?.karts?.length'):break
    except Exception:pass
   embedded.wait_for_timeout(200)
  else:raise AssertionError('Sandboxed receiver did not render race graphics')
  live=frames[0];wait(live,'__game.karts.every(k=>k.remote && !k.isPlayer)')
  assert live.evaluate('window.origin')=='null'
  wait(live,'__game.karts.some(k=>k.poses?.length>0)')
  embedded.bring_to_front();wait(live,'__game.renderer.info.render.frame>10')
  embedded.wait_for_timeout(1000)
  embedded.screenshot(path=str(reports/'anonymous-live-receiver-sandbox.png'),full_page=True)
  results.append('Cross-origin opaque receiver sandbox loads the board, graphics and live poses')
  state=guest.request.get(info['url']+'/qa/state').json();assert len(state['events'][0]['heat']['seats'])==2 and state['participants']==2
  results.append('Anonymous viewers consume no player seats and create no participants')
  assert operator.request.put(publish,data={'enabled':False},headers={'X-RoomGoblin-Learning':'1'}).status==200
  board_frame=next(f for f in embedded.frames if '/mariokart/leaderboard?event=' in f.url)
  wait(board_frame,'!document.querySelector("#live-game").hasAttribute("src")',timeout=25000)
  assert board_frame.locator('#live-game').get_attribute('src') is None
  results.append('Unpublishing clears anonymous standings and closes the live graphics')
  browser.close()
finally:
 process.terminate();process.wait(timeout=10)
 report={'passed':len(results),'failed':0 if len(results)==6 and not errors else 1,'skipped':0,'checks':results,'browserErrors':errors}
 (reports/'anonymous-browser.json').write_text(json.dumps(report,indent=2));print(json.dumps(report))
if report['failed']:sys.exit(1)
