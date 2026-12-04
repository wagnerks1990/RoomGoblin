"""SCORM multiplayer launch failure stays visible; retry joins without silent solo fallback."""
from pathlib import Path
import subprocess,sys,json
from playwright.sync_api import sync_playwright
repo=Path(__file__).resolve().parent.parent
source,reports=map(Path,sys.argv[1:3]);reports.mkdir(parents=True,exist_ok=True)
process=subprocess.Popen(['node',str(repo/'test/helpers/kart-browser-server.cjs'),str(source.resolve()),'2'],cwd=repo,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
info=json.loads(process.stdout.readline());checks=[];errors=[]
mock="""window.commitOK=false;window.store={'cmi.core.student_id':'SYNTHETIC','cmi.core.student_name':'QA Driver'};window.API={LMSInitialize:()=> 'true',LMSGetValue:k=>store[k]||'',LMSSetValue:(k,v)=>{store[k]=v;return 'true'},LMSCommit:()=>window.commitOK?'true':'false',LMSFinish:()=> 'true'};if(location.pathname==='/')Object.defineProperty(window,'localStorage',{get(){throw new DOMException('Blocked presentation storage','SecurityError')}});"""
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(channel='msedge',headless=True,args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
  context=browser.new_context();page=context.new_page();page.on('pageerror',lambda e:errors.append(str(e)));page.add_init_script(mock.replace('SYNTHETIC','synthetic-one'));page.goto(info['url'])
  page.get_by_role('button',name='Play multiplayer',exact=True).click()
  page.locator('#connection-status').get_by_text('Save the private race credential',exact=False).wait_for(timeout=15000)
  assert page.locator('#overlay').is_visible() and page.locator('#game').get_attribute('src') is None
  checks.append('Failed LMS save shows a visible connection error and never opens solo')
  outage={'pending':True}
  def interrupted(route):
   if outage['pending']:outage['pending']=False;route.abort('failed')
   else:route.continue_()
  page.route('**/enroll',interrupted)
  page.evaluate('window.commitOK=true');page.get_by_role('button',name='Play multiplayer',exact=True).click()
  page.locator('#connection-status').get_by_text('Cannot reach RoomGoblin',exact=False).wait_for(timeout=15000)
  assert page.locator('#game').get_attribute('src') is None
  page.locator('#kart-board').get_by_text('Connected',exact=False).wait_for(timeout=90000)
  assert 'players=2' in page.locator('#game').get_attribute('src') and not page.locator('#overlay').is_visible()
  checks.append('A failed fetch recovers automatically without solo fallback or lost saved identity')
  checks.append('Retry connects to multiplayer despite blocked parent presentation storage')
  other=browser.new_context();second=other.new_page();second.on('pageerror',lambda e:errors.append(str(e)));second.add_init_script(mock.replace('SYNTHETIC','synthetic-two').replace('window.commitOK=false','window.commitOK=true'));second.goto(info['url']);second.get_by_role('button',name='Play multiplayer',exact=True).click()
  for p in [page,second]:p.wait_for_function("document.querySelector('#game').contentWindow.__game?.state==='race'",timeout=90000)
  state=context.request.get(info['url']+'/qa/state').json();assert state['participants']==2 and len(state['events'][0]['heat']['seats'])==2
  checks.append('Two distinct SCORM identities join the same private human race')
  queued_context=browser.new_context();queued=queued_context.new_page();queued.on('pageerror',lambda e:errors.append(str(e)));queued.add_init_script(mock.replace('SYNTHETIC','synthetic-three').replace('window.commitOK=false','window.commitOK=true'));queued.goto(info['url'])
  queued.get_by_role('button',name='Join race / queue for next heat',exact=True).click()
  queued.locator('#game-status').get_by_text('Position 1',exact=False).wait_for(timeout=90000)
  assert queued.evaluate('RoomGoblinKart.active')
  checks.append('An extra student explicitly joins the next-heat queue with visible position')
  page.close()
  queued.wait_for_function("document.querySelector('#game').contentWindow.__game?.state==='race'",timeout=90000)
  checks.append('The queued student automatically enters the next available heat')
  queued.screenshot(path=str(reports/'student-multiplayer-race.png'),full_page=True)
  browser.close()
finally:
 process.terminate();process.wait(timeout=10)
 result={'passed':len(checks),'failed':0 if len(checks)==6 and not errors else 1,'checks':checks,'browserErrors':errors}
 (reports/'scorm-start-browser.json').write_text(json.dumps(result,indent=2));print(json.dumps(result))
if result['failed']:sys.exit(1)
