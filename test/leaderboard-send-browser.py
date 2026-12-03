"""Real teacher UI, synthetic command transport: never controls physical displays.
Usage: py -3.11 test/leaderboard-send-browser.py BUILT_GAME_SOURCE REPORT_DIRECTORY
"""
from pathlib import Path
import subprocess,sys,json
from playwright.sync_api import sync_playwright
repo=Path(__file__).resolve().parent.parent
source,reports=map(Path,sys.argv[1:3]);reports.mkdir(parents=True,exist_ok=True)
process=subprocess.Popen(['node',str(repo/'test/helpers/kart-browser-server.cjs'),str(source.resolve()),'2'],cwd=repo,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
info=json.loads(process.stdout.readline());checks=[];errors=[]
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(channel='msedge',headless=True)
  context=browser.new_context(viewport={'width':1440,'height':1000});page=context.new_page();page.on('pageerror',lambda e:errors.append(str(e)))
  assert context.request.post(info['teacherUrl']+'/api/v1/auth/login',data={'username':'teacher-test','password':'synthetic-test-password'}).status==200
  page.goto(info['teacherUrl']+'/learn/mariokart?activity='+info['activityId'])
  page.get_by_role('button',name='Send board to displays',exact=True).click()
  picker=page.get_by_role('dialog');picker.get_by_label('TV 1 · online',exact=True).check();picker.get_by_label('Board view').select_option('standings')
  assert picker.get_by_text('Disabled screen',exact=False).count()==0
  picker.get_by_role('button',name='Send to selected displays',exact=True).click();picker.wait_for(state='detached')
  commands=context.request.get(info['teacherUrl']+'/qa/commands').json()['commands'];assert len(commands)==1
  assert commands[0]['target']==['tv1'] and commands[0]['payload']['leaderboard']=={'kind':'mariokart','event':info['eventId'],'view':'standings'}
  assert commands[0]['payload']['muted'] and commands[0]['payload']['volume']==0
  checks.append('Mario Kart picker publishes and sends only the chosen standings view/receiver')
  page.get_by_role('button',name='Send board to displays',exact=True).click();picker=page.get_by_role('dialog');picker.get_by_label('TV 2 · offline',exact=True).check()
  page.wait_for_timeout(3500);assert picker.get_by_label('TV 2 · offline',exact=True).is_checked()
  page.screenshot(path=str(reports/'mariokart-send-picker.png'),full_page=True)
  picker.get_by_role('button',name='Send to selected displays',exact=True).click();picker.wait_for(state='detached')
  commands=context.request.get(info['teacherUrl']+'/qa/commands').json()['commands'];assert len(commands)==2 and commands[-1]['target']==['tv2'] and commands[-1]['payload']['leaderboard']['view']=='live'
  checks.append('Live-view selection survives race-desk polling and supports an offline receiver')
  page.get_by_role('button',name='Send board to displays',exact=True).click();page.get_by_role('dialog').get_by_role('button',name='Cancel',exact=True).click()
  assert len(context.request.get(info['teacherUrl']+'/qa/commands').json()['commands'])==2
  checks.append('Cancel sends no command; disabled receivers are omitted')
  page.goto(info['teacherUrl']+'/learn/chess');page.wait_for_function("document.getElementById('send-tv-board').onclick!==null",timeout=30000)
  page.get_by_role('button',name='Send leaderboard to displays',exact=True).click();picker=page.get_by_role('dialog')
  picker.get_by_label('TV 1 · online',exact=True).check();picker.get_by_label('TV 2 · offline',exact=True).check()
  page.screenshot(path=str(reports/'chess-send-picker.png'),full_page=True)
  picker.get_by_role('button',name='Send to selected displays',exact=True).click();picker.wait_for(state='detached')
  commands=context.request.get(info['teacherUrl']+'/qa/commands').json()['commands'];assert len(commands)==3 and commands[-1]['target']==['tv1','tv2'] and commands[-1]['payload']['leaderboard']=={'kind':'chess'}
  checks.append('Chess uses the same picker to send its native leaderboard to multiple receivers')
  guest=browser.new_context();public=guest.new_page();public.on('pageerror',lambda e:errors.append(str(e)));public.goto(info['teacherUrl']+'/mariokart')
  public.get_by_role('button',name='Open board',exact=True).wait_for();public.get_by_label('Published event').select_option(info['eventId']);public.get_by_role('button',name='Open board',exact=True).click()
  assert '/mariokart?event=' in public.url
  assert guest.request.get(info['teacherUrl']+'/chess/leaderboard').status==200
  assert guest.request.post(info['teacherUrl']+'/api/v1/commands',data=commands[-1]).status==403
  checks.append('Public Mario Kart event selection and chess standings need no login; sending remains protected')
  browser.close()
finally:
 process.terminate();process.wait(timeout=10)
 report={'passed':len(checks),'failed':0 if len(checks)==5 and not errors else 1,'skipped':0,'checks':checks,'browserErrors':errors,'physicalCommands':0}
 (reports/'send-browser.json').write_text(json.dumps(report,indent=2));print(json.dumps(report))
if report['failed']:sys.exit(1)
