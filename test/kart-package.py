"""Validate the standalone ZIP and a synthetic configured copy (no real capabilities).
Usage: py -3.11 test/kart-package.py TEMPLATE_ZIP REPORT_DIRECTORY
"""
from pathlib import Path
import sys, json, zipfile, subprocess, tempfile, hashlib
import xml.etree.ElementTree as ET

package, reports=map(Path,sys.argv[1:3]);reports.mkdir(parents=True,exist_ok=True)
repo=Path(__file__).resolve().parent.parent
checks=[]
with zipfile.ZipFile(package) as z:
 names=z.namelist();assert z.testzip() is None
 assert len(names)==len(set(names)) and all('..' not in Path(n).parts and not Path(n).is_absolute() for n in names)
 tree=ET.fromstring(z.read('imsmanifest.xml'));ns={'i':'http://www.imsproject.org/xsd/imscp_rootv1p1p2'}
 assert tree.attrib['identifier']=='RG-MK64-MULTIPLAYER-1'
 assert {n.attrib['href'] for n in tree.findall('.//i:file',ns)}==set(names)-{'imsmanifest.xml'}
 checks.append('ZIP integrity, safe unique paths and full manifest coverage')
 assert 'questions.js' not in names and 'assessment-guard.js' not in names
 host=z.read('app.js').decode();assert 'cmi.core.score' not in host and 'cmi.interactions' not in host and 'lesson_status' not in host
 assert 'QUESTIONS' not in host and 'Play multiplayer' in z.read('index.html').decode()
 checks.append('No question bank, CFU overlay, grades or completion writes in standalone host')
 assert 'allow-same-origin' in z.read('index.html').decode()
 assert "connect-src 'self'" in z.read('game/index.html').decode()
 assert sum(n.endswith('/course.json') for n in names)>=20
 assert z.read('kart-config.js').decode().strip()=='window.ROOMGOBLIN_KART=null;'
 checks.append('Local game assets, restricted child network policy and no production credentials')
 with tempfile.TemporaryDirectory() as temporary:
  tmp=Path(temporary);config=tmp/'connection.json';output=tmp/'configured.zip'
  cfg={'origin':'https://students.example.test','activityId':'12345678-1234-1234-1234-123456789abc','enrollmentKey':'a'*64,'build':'mk64js-v0.0.17-rg1'}
  config.write_text(json.dumps(cfg))
  tool=repo/'tools/configure-kart-scorm.cjs'
  subprocess.run(['node',str(tool),str(package.resolve()),str(config),str(output)],cwd=repo,check=True,capture_output=True)
  with zipfile.ZipFile(output) as configured:
   assert set(configured.namelist())==set(names)
   assert all(configured.read(n)==z.read(n) for n in names if n!='kart-config.js')
   assert cfg['origin'] in configured.read('kart-config.js').decode()
  result=subprocess.run(['node',str(tool),str(package.resolve()),str(config),str(output)],cwd=repo,capture_output=True)
  assert result.returncode!=0
  checks.append('Configuration changes only connection file and refuses to overwrite existing ZIP')
result={'passed':len(checks),'failed':0,'skipped':0,'checks':checks,'zip':str(package.resolve()),'bytes':package.stat().st_size,'sha256':hashlib.sha256(package.read_bytes()).hexdigest()}
(reports/'package-validation.json').write_text(json.dumps(result,indent=2));print(json.dumps(result))
