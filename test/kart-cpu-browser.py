"""Teacher Enter-to-CPU regression with real local graphics and an isolated relay."""
from pathlib import Path
import subprocess,sys,json,re
from playwright.sync_api import sync_playwright
repo=Path(__file__).resolve().parent.parent
source,reports=map(Path,sys.argv[1:3]);reports.mkdir(parents=True,exist_ok=True)
process=subprocess.Popen(['node',str(repo/'test/helpers/kart-browser-server.cjs'),str(source.resolve()),'4'],cwd=repo,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
info=json.loads(process.stdout.readline());checks=[];errors=[]
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(channel='msedge',headless=True,args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
  context=browser.new_context(viewport={'width':1440,'height':1000})
  def config(route):
   response=route.fetch();route.fulfill(response=response,body=response.text().replace('https://localhost:','http://localhost:'))
  context.route('**/play/kart-config.js?*',config)
  assert context.request.post(info['teacherUrl']+'/api/v1/auth/login',data={'username':'teacher-test','password':'synthetic-test-password'}).status==200
  page=context.new_page();page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto(info['teacherUrl']+'/learn/mariokart/play/?activity='+info['activityId']+'&event='+info['eventId'])
  page.locator('#kart-board').get_by_text('Connected',exact=False).wait_for(timeout=90000)
  checks.append('Teacher automatically joins the selected multiplayer lobby')
  frame=page.frame_locator('#game');frame.locator('#game').press('Enter')
  page.wait_for_function("document.querySelector('#game').contentWindow.__game?.state==='race'",timeout=90000)
  page.locator('#kart-board').get_by_text('CPU and solo play stay local',exact=False).wait_for(timeout=10000)
  frame_url=page.locator('#game').get_attribute('src')
  page.wait_for_timeout(10000)
  assert page.locator('#game').get_attribute('src')==frame_url
  assert page.evaluate("document.querySelector('#game').contentWindow.__game.state")=='race'
  assert not page.evaluate('RoomGoblinKart.active')
  assert page.evaluate("document.querySelector('#game').contentWindow.__game.karts.some(k=>!k.isPlayer&&!k.remote)")
  page.screenshot(path=str(reports/'teacher-cpu-race.png'),full_page=True)
  checks.append('Enter starts a local CPU race that survives three matchmaking intervals')
  state=context.request.get(info['url']+'/qa/state').json()
  assert state['events'][0]['heat']['status']=='aborted'
  monitor=context.request.get(info['teacherUrl']+'/api/v1/learning/teacher/activities/'+info['activityId']+'/kart/monitor').json()
  assert not monitor['events'][0]['players'] and not monitor['events'][0]['queue']
  checks.append('CPU play releases the multiplayer seat without reconnecting')
  page.get_by_role('button',name='Classroom races & leaderboard',exact=True).click()
  page.get_by_role('button',name=re.compile('^Join ')).click()
  page.locator('#kart-board').get_by_text('Connected',exact=False).wait_for(timeout=90000)
  assert page.evaluate('RoomGoblinKart.active')
  checks.append('Explicitly joining a classroom heat reconnects after CPU play')
  browser.close()
finally:
 process.terminate();process.wait(timeout=10)
 result={'passed':len(checks),'failed':0 if len(checks)==4 and not errors else 1,'checks':checks,'browserErrors':errors}
 (reports/'cpu-browser.json').write_text(json.dumps(result,indent=2));print(json.dumps(result))
if result['failed']:sys.exit(1)
