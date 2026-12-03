"""Real-browser teacher desk, spectator, queue controls and teacher play test.
Synthetic loopback fixtures only. Usage: py -3.11 test/kart-portal-browser.py SOURCE REPORTS
"""
from pathlib import Path
import subprocess,sys,json
from playwright.sync_api import sync_playwright

repo=Path(__file__).resolve().parent.parent
source,reports=map(Path,sys.argv[1:3]);reports.mkdir(parents=True,exist_ok=True)
process=subprocess.Popen(['node',str(repo/'test/helpers/kart-browser-server.cjs'),str(source.resolve()),'2'],cwd=repo,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
info=json.loads(process.stdout.readline());results=[];errors=[]
mock="""window.store={'cmi.core.student_id':'ID','cmi.core.student_name':'QA Driver'};window.API={LMSInitialize:()=> 'true',LMSGetValue:k=>store[k]||'',LMSSetValue:(k,v)=>{store[k]=v;return 'true'},LMSCommit:()=> 'true',LMSFinish:()=> 'true'};"""
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(channel='msedge',headless=True,args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
  students=[]
  for i in range(3):
   context=browser.new_context(viewport={'width':1100,'height':850});p=context.new_page();p.add_init_script(mock.replace('ID','synthetic-'+str(i)));p.goto(info['url']);p.locator('#multiplayer').click();students.append(p)
  for p in students[:2]:p.wait_for_function("document.querySelector('#game').contentWindow.__game?.state==='race'",timeout=90000)
  students[2].wait_for_function("document.querySelector('#kart-board').innerText.includes('Queued')",timeout=90000)
  context=browser.new_context(viewport={'width':1440,'height':1050});context.on('page',lambda p:p.on('pageerror',lambda e:errors.append(str(e))))
  # The test gateway is loopback HTTP. Production responses keep their real HTTPS/WSS origin.
  def credentials(route):
   r=route.fetch();data=r.json();data['origin']=info['socketOrigin'];route.fulfill(response=r,json=data)
  context.route('**/kart/credential',credentials)
  def config(route):
   r=route.fetch();route.fulfill(response=r,body=r.text().replace('https://localhost:','http://localhost:'))
  context.route('**/play/kart-config.js?*',config)
  assert context.request.post(info['teacherUrl']+'/api/v1/auth/login',data={'username':'teacher-test','password':'synthetic-test-password'}).status==200
  desk=context.new_page();desk.goto(info['teacherUrl']+'/learn/mariokart?activity='+info['activityId'])
  desk.get_by_role('button',name='Watch live race',exact=True).wait_for(timeout=30000)
  assert desk.get_by_text('Next heat · 1 waiting',exact=True).is_visible()
  results.append({'test':'Authenticated teacher portal monitors live grid and waiting queue','passed':True})
  desk.get_by_role('button',name='Remove from queue',exact=True).click()
  desk.get_by_role('button',name='Add to queue',exact=True).wait_for(timeout=30000)
  students[2].wait_for_function("document.querySelector('#kart-board').innerText.includes('Teacher moved you')",timeout=30000)
  desk.get_by_role('button',name='Add to queue',exact=True).click()
  desk.get_by_text('Next heat · 1 waiting',exact=True).wait_for(timeout=30000)
  results.append({'test':'Teacher removes and re-adds a connected waiting student from the portal','passed':True})
  desk.get_by_role('button',name='Watch live race',exact=True).click()
  desk.wait_for_function("document.querySelector('#watch').contentWindow.document.querySelector('#game')?.contentWindow.__game?.karts.length===2",timeout=90000)
  spectator=desk.frames[-1]
  spectator.wait_for_function('__game.karts.every(k=>k.remote)',timeout=30000)
  assert spectator.evaluate('__game.karts.every(k=>!k.isPlayer)')
  results.append({'test':'Live graphics spectator renders two remote racers without occupying a seat','passed':True})
  desk.screenshot(path=str(reports/'teacher-race-desk-live.png'),full_page=True)
  desk.get_by_role('button',name='Publish read-only leaderboard',exact=True).click()
  desk.get_by_role('link',name='Open leaderboard URL',exact=True).wait_for(timeout=30000)
  results.append({'test':'Teacher publishes a separate read-only leaderboard URL','passed':True})
  board=context.new_page();board.goto(info['teacherUrl']+'/mariokart/leaderboard?event='+info['eventId'])
  board.locator('#drivers .driver').first.wait_for(timeout=30000)
  assert board.locator('#drivers .driver').count()==2
  assert board.locator('#live-panel').is_hidden()
  assert 'Luigi Raceway' in board.locator('#course').inner_text()
  assert board.locator('#totals .total').count()==4
  board.screenshot(path=str(reports/'leaderboard-players-stats.png'),full_page=True)
  board.set_viewport_size({'width':390,'height':844})
  assert board.evaluate('document.documentElement.scrollWidth <= innerWidth')
  results.append({'test':'Published themed board shows reduced players, queue counts and responsive stats without a game socket','passed':True})
  desk.get_by_role('button',name='Close viewer',exact=True).click()
  combined=context.new_page();combined.goto(info['teacherUrl']+'/learn/mariokart/board?'+ 'activity='+info['activityId']+'&event='+info['eventId']+'&view=live')
  for _ in range(450):
   if combined.evaluate("() => document.querySelector('#live-game').contentWindow.__game?.karts.length===2"):break
   combined.wait_for_timeout(200)
  else:raise AssertionError('Public live game did not initialize')
  assert combined.frames[-1].evaluate('() => __game.karts.every(k=>k.remote && !k.isPlayer)')
  frame_element=combined.locator('#live-game').element_handle()
  combined.wait_for_timeout(5500)
  assert combined.locator('#live-game').element_handle().evaluate('(el, original)=>el===original',frame_element)
  assert combined.locator('#live-panel').is_visible()
  combined.screenshot(path=str(reports/'leaderboard-live-game.png'),full_page=True)
  results.append({'test':'Combined board renders actual remote game graphics and keeps its spectator frame across polling','passed':True})
  combined.close();board.close()

  with desk.expect_popup() as popup:
   desk.get_by_role('link',name='Join this event & play',exact=True).click()
  play=popup.value
  play.locator('#kart-board').wait_for(timeout=30000)
  play.wait_for_function("document.querySelector('#kart-board')?.innerText.includes('Queued')",timeout=90000)
  desk.get_by_text('Next heat · 2 waiting',exact=True).wait_for(timeout=30000)
  assert desk.get_by_text('Teacher Ms.',exact=False).count()>0
  results.append({'test':'Teacher joins the same FIFO queue through the portal play window','passed':True})
  browser.close()
except Exception as e:
 results.append({'test':'Portal browser integration','passed':False,'error':str(e)});raise
finally:
 process.terminate();process.wait(timeout=10)
 report={'passed':sum(r['passed'] for r in results),'failed':sum(not r['passed'] for r in results),'skipped':0,'tests':results,'browserErrors':errors}
 (reports/'portal-browser.json').write_text(json.dumps(report,indent=2));print(json.dumps(report))
 if errors:sys.exit(1)
