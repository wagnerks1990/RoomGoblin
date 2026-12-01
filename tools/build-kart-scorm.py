"""Build an ungraded multiplayer SCORM from reviewed local game assets and v0.0.17 source.
Usage: py tools/build-kart-scorm.py CFU_SOURCE SOLO_GAME_SOURCE NEW_OUTPUT_DIRECTORY
Requires the solo game source's installed node_modules (npm ci). Game assets stay outside Git.
"""
from pathlib import Path
import sys, shutil, subprocess, json, hashlib, zipfile
import xml.etree.ElementTree as ET

cfu, game, out = map(lambda s: Path(s).resolve(), sys.argv[1:4])
if out.exists():
    raise RuntimeError('Choose a new output directory; previous packages are preserved.')
repo = Path(__file__).resolve().parent.parent
adapter = repo / 'public/learn/kart-scorm'
out.mkdir(parents=True)
source = out / 'source'
shutil.copytree(cfu, source)
build = out / 'game-source'
shutil.copytree(game, build, ignore=shutil.ignore_patterns('.git', 'node_modules'))
# A private local build reuses the reviewed dependency installation, without downloads.
if sys.platform == 'win32':
    subprocess.run(['cmd', '/c', 'mklink', '/J', str(build/'node_modules'), str(game/'node_modules')], check=True, capture_output=True)
else:
    (build/'node_modules').symlink_to(game/'node_modules', target_is_directory=True)
shutil.copy2(adapter/'kart-net.js', build/'src/net.js')
main = build/'src/main.js'
code = main.read_text(encoding='utf8')
old = 'const PLAYERS_WANTED = 0; // No online services in the SCORM edition.'
if code.count(old) != 1:
    raise RuntimeError('Use the reviewed v0.0.17 solo source baseline.')
code = code.replace(old, "const PLAYERS_WANTED = Math.min(4, Math.max(0, +params.get('players') || 0));")
code = code.replace("dr: k.drift, b: k.boost, sp: k.spin, sv: k.steerVis, c: k.crossings, f:", "dr: k.drift, b: k.boost, sp: k.spin, sv: k.steerVis, assisted: autopilot, c: k.crossings, f:")
# Keep all online peers on the same physics rules. Offline controls remain available.
code = code.replace("if (e.code === 'KeyJ' && !e.repeat)", "if (e.code === 'KeyJ' && !e.repeat && !online)")
code = code.replace("vsTakeover = raceMode === 'vs' && net.players.length >= 3;", "vsTakeover = false; // RoomGoblin removes disconnected human seats; no CPU replacements.")
code += "\naddEventListener('pagehide', () => net?.leave());\n"
main.write_text(code, encoding='utf8')
subprocess.run(['node', str(game/'node_modules/vite/bin/vite.js'), 'build', '--outDir', str(source/'game')], cwd=build, check=True)
# Vite's game output is regenerated; preserve the CFU pause/focus bridge.
shutil.copy2(cfu/'game/kart-bridge.js', source/'game/kart-bridge.js')
index = source/'game/index.html'
index.write_text(index.read_text(encoding='utf8').replace('<head>', '<head>\n<script src="kart-bridge.js"></script>', 1), encoding='utf8')
shutil.copy2(adapter/'kart-client.js', source/'kart-client.js')
(source/'kart-config.js').write_text('window.ROOMGOBLIN_KART=null;\n', encoding='utf8')
shutil.copy2(adapter/'game-host.html', source/'index.html')
shutil.copy2(adapter/'game-host.js', source/'app.js')
shutil.copy2(adapter/'game-host.css', source/'style.css')
for name in ['questions.js', 'assessment-guard.js']:
    (source/name).unlink(missing_ok=True)
# A distinct activity identity prevents overwriting the completed CFU attempt.
manifest = source/'imsmanifest.xml'
ET.register_namespace('', 'http://www.imsproject.org/xsd/imscp_rootv1p1p2')
ET.register_namespace('adlcp', 'http://www.adlnet.org/xsd/adlcp_rootv1p2')
tree = ET.parse(manifest)
tree.getroot().set('identifier', 'RG-MK64-MULTIPLAYER-1')
tree.getroot().set('version', '2.0')
for title in tree.findall('.//{http://www.imsproject.org/xsd/imscp_rootv1p1p2}title'):
    title.text = 'Mario Kart 64 RoomGoblin multiplayer — ungraded'
resource = tree.find('.//{http://www.imsproject.org/xsd/imscp_rootv1p1p2}resource')
for node in list(resource):
    resource.remove(node)
for p in sorted(source.rglob('*')):
    if p.is_file() and p != manifest:
        ET.SubElement(resource, '{http://www.imsproject.org/xsd/imscp_rootv1p1p2}file', href=p.relative_to(source).as_posix())
tree.write(manifest, encoding='utf-8', xml_declaration=True)
package = out/'Mario-Kart-64-Multiplayer-SCORM12-Template-v2.zip'
with zipfile.ZipFile(package, 'w', zipfile.ZIP_DEFLATED, compresslevel=6) as z:
    for p in source.rglob('*'):
        if p.is_file():
            z.write(p, p.relative_to(source).as_posix())
print(json.dumps({'zip': str(package), 'bytes': package.stat().st_size, 'sha256': hashlib.sha256(package.read_bytes()).hexdigest()}))
