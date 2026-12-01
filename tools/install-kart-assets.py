"""Install reviewed assets for authenticated teacher play/spectating.
Usage on the appliance: python3 tools/install-kart-assets.py ZIP DATA_DIR
Only game/ entries are extracted; existing asset trees are preserved.
"""
from pathlib import Path, PurePosixPath
import sys, os, stat, zipfile, hashlib, json, tempfile, shutil

package, data = map(lambda value: Path(value).resolve(), sys.argv[1:3])
base = data/'learning-kart'
base.mkdir(mode=0o750, parents=True, exist_ok=True)
if base.is_symlink() or not base.resolve().is_relative_to(data):
    raise RuntimeError('Use the managed persistent asset directory.')
destination = base/'mk64js-v0.0.17-rg1'
digest = hashlib.sha256(package.read_bytes()).hexdigest()
if destination.exists():
    receipt = json.loads((destination/'.asset-receipt.json').read_text())
    if receipt.get('zipSha256') != digest:
        raise RuntimeError('Existing assets differ; preserve them and stage a reviewed new build version.')
    print(json.dumps({'installed': True, 'unchanged': True, 'files': receipt['files']}))
    sys.exit(0)
stage = Path(tempfile.mkdtemp(prefix='.stage-', dir=base))
try:
    with zipfile.ZipFile(package) as archive:
        entries = [e for e in archive.infolist() if e.filename.startswith('game/') and not e.is_dir()]
        if not 100 <= len(entries) <= 10000 or sum(e.file_size for e in entries) > 1024**3:
            raise RuntimeError('Use the reviewed complete game ZIP.')
        seen = set()
        for entry in entries:
            relative = PurePosixPath(entry.filename)
            if relative.is_absolute() or any(p in ('..', '.') for p in relative.parts) or '\\' in entry.filename or entry.filename in seen or stat.S_ISLNK(entry.external_attr >> 16):
                raise RuntimeError('Unsafe or duplicate asset path.')
            seen.add(entry.filename)
            target = stage.joinpath(*relative.parts)
            if not target.resolve().is_relative_to(stage):
                raise RuntimeError('Asset target escapes staging.')
            target.parent.mkdir(mode=0o750, parents=True, exist_ok=True)
            with archive.open(entry) as source, target.open('xb') as output:
                shutil.copyfileobj(source, output, 1024*1024)
    receipt = {'build': 'mk64js-v0.0.17-rg1', 'zipSha256': digest, 'files': len(entries)}
    (stage/'.asset-receipt.json').write_text(json.dumps(receipt))
    for target in [stage, *stage.rglob('*')]:
        target.chmod(0o750 if target.is_dir() else 0o640)
        if hasattr(os, 'geteuid') and os.geteuid() == 0:
            os.chown(target, 10001, 10001)
    stage.rename(destination)
    base.chmod(0o750)
    if hasattr(os, 'geteuid') and os.geteuid() == 0:
        os.chown(base, 10001, 10001)
    print(json.dumps({'installed': True, **receipt}))
finally:
    if stage.exists() and stage.resolve().is_relative_to(base.resolve()):
        shutil.rmtree(stage)
