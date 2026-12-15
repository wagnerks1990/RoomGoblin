"""Bounded ZIP64 metadata and streaming extraction for operational backups."""
import base64
import hashlib
import json
import os
import stat
import sys
import zipfile

CHUNK = 1024 * 1024

def archive_identity(value):
    return (value.st_dev, value.st_ino, value.st_size, value.st_mtime_ns, value.st_ctime_ns)

def assert_unchanged(z):
    if archive_identity(os.fstat(z._rg_source.fileno())) != z._rg_identity:
        raise ValueError('Archive changed during validation or extraction')

def validate(archive, limits):
    cap = lambda key, default: int(limits.get(key, default))
    fd = os.open(archive, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
    source = os.fdopen(fd, 'rb')
    z = None
    try:
        source_stat = os.fstat(source.fileno())
        if not stat.S_ISREG(source_stat.st_mode):
            raise ValueError('Archive must be a regular file')
        if source_stat.st_size > cap('maxArchiveBytes', 16 * 1024**3):
            raise ValueError('Archive exceeds archive-size limit')
        # Read central metadata and entries from this same non-symlink inode.
        end = zipfile._EndRecData(source)
        if not end or end[zipfile._ECD_SIZE] > 64 * CHUNK or end[zipfile._ECD_ENTRIES_TOTAL] > cap('maxEntries', 100000):
            raise ValueError('Archive directory exceeds metadata limits')
        z = zipfile.ZipFile(source)
        z._rg_source = source
        z._rg_identity = archive_identity(source_stat)
        entries = z.infolist()
        if len(entries) > cap('maxEntries', 100000):
            raise ValueError('Archive contains too many entries')
        seen, files, spellings, total, result = set(), set(), {}, 0, []
        for item in entries:
            name = item.filename
            path = name[:-1] if item.is_dir() else name
            parts = path.split('/')
            if not path or '\\' in name or '\x00' in item.orig_filename or ':' in name or any(p in ('', '.', '..') for p in parts):
                raise ValueError('Unsafe or non-canonical archive path')
            if name != 'backup-manifest.json' and parts[0] not in ('classroom-hub', 'services', 'recovery-secrets'):
                raise ValueError('Unexpected restore entry')
            if len(parts) == 1 and name != 'backup-manifest.json' and not item.is_dir():
                raise ValueError('Archive root must be a directory')
            for index in range(1, len(parts) + 1):
                prefix = '/'.join(parts[:index])
                key = prefix.casefold()
                if key in spellings and spellings[key] != prefix:
                    raise ValueError('Case-colliding archive directory')
                spellings[key] = prefix
            folded = path.casefold()
            if folded in seen:
                raise ValueError('Duplicate or case-colliding archive path')
            seen.add(folded)
            if not item.is_dir():
                files.add(folded)
            mode = item.external_attr >> 16
            kind = stat.S_IFMT(mode)
            if kind and kind != (stat.S_IFDIR if item.is_dir() else stat.S_IFREG):
                raise ValueError('Special files are not permitted')
            if item.flag_bits & 1:
                raise ValueError('Encrypted ZIP entries are not permitted')
            if item.compress_type not in (zipfile.ZIP_STORED, zipfile.ZIP_DEFLATED):
                raise ValueError('Unsupported ZIP compression')
            if item.file_size < 0 or item.file_size > cap('maxExpandedBytes', 16 * 1024**3):
                raise ValueError('Archive entry exceeds expanded-size limit')
            total += item.file_size
            if total > cap('maxExpandedBytes', 16 * 1024**3):
                raise ValueError('Archive exceeds expanded-size limit')
            result.append({'entryName': name, 'isDirectory': item.is_dir(), 'header': {'size': item.file_size, 'attr': item.external_attr}})
        for item in result:
            parts = item['entryName'].rstrip('/').casefold().split('/')
            if any('/'.join(parts[:i]) in files for i in range(1, len(parts))):
                raise ValueError('File/directory prefix collision')
        manifest_bytes = None
        if 'backup-manifest.json' in z.namelist():
            entry = z.getinfo('backup-manifest.json')
            if entry.file_size > cap('maxManifestBytes', CHUNK):
                raise ValueError('Manifest exceeds metadata limit')
            with z.open(entry) as source:
                manifest_bytes = source.read(cap('maxManifestBytes', CHUNK) + 1)
            if len(manifest_bytes) > cap('maxManifestBytes', CHUNK):
                raise ValueError('Manifest exceeds metadata limit')
        manifest = json.loads(manifest_bytes) if manifest_bytes is not None else None
        if limits.get('hashEntries') is True:
            for item, descriptor in zip(entries, result):
                if item.is_dir() or item.filename == 'backup-manifest.json':
                    continue
                digest, copied = hashlib.sha256(), 0
                with z.open(item) as reader:
                    while True:
                        chunk = reader.read(CHUNK)
                        if not chunk:
                            break
                        copied += len(chunk)
                        if copied > item.file_size:
                            raise ValueError('Entry exceeds declared size')
                        digest.update(chunk)
                if copied != item.file_size:
                    raise ValueError('Entry size does not match directory')
                descriptor['header']['sha256'] = digest.hexdigest()

        assert_unchanged(z)
        return z, {'entries': result, 'manifest': manifest, 'manifestBase64': base64.b64encode(manifest_bytes).decode('ascii') if manifest_bytes is not None else None, 'expandedBytes': total}
    except BaseException:
        if z is not None:
            z.close()
        source.close()
        raise

def safe_root(target):
    target = os.path.abspath(target)
    current = os.open(os.path.sep, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW)
    try:
        for part in target.split(os.path.sep)[1:]:
            if not part:
                continue
            try:
                os.mkdir(part, mode=0o700, dir_fd=current)
            except FileExistsError:
                pass
            try:
                child = os.open(part, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW, dir_fd=current)
            except OSError as exc:
                raise ValueError('Extraction path must contain only real directories') from exc
            os.close(current)
            current = child
        if os.listdir(current):
            raise ValueError('Extraction destination must be empty')
        return current
    except BaseException:
        os.close(current)
        raise

def extract(z, result, target):
    assert_unchanged(z)
    root = safe_root(target)
    try:
        for item in z.infolist():
            parts = item.filename.rstrip('/').split('/')
            parent = os.dup(root)
            try:
                for part in parts if item.is_dir() else parts[:-1]:
                    try:
                        os.mkdir(part, mode=0o700, dir_fd=parent)
                    except FileExistsError:
                        pass
                    child = os.open(part, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW, dir_fd=parent)
                    os.close(parent)
                    parent = child
                if item.is_dir():
                    continue
                fd = os.open(parts[-1], os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o600, dir_fd=parent)
                copied = 0
                with os.fdopen(fd, 'wb') as dest, z.open(item) as source:
                    while True:
                        chunk = source.read(CHUNK)
                        if not chunk:
                            break
                        copied += len(chunk)
                        if copied > item.file_size:
                            raise ValueError('Entry exceeds declared size')
                        dest.write(chunk)
                    if copied != item.file_size:
                        raise ValueError('Entry size does not match directory')
            finally:
                os.close(parent)
        assert_unchanged(z)
    finally:
        os.close(root)

if __name__ == '__main__':
    try:
        mode, archive, limits = sys.argv[1], sys.argv[2], json.loads(sys.argv[3])
        z, result = validate(archive, limits)
        with z:
            if mode == 'extract':
                extract(z, result, sys.argv[4])
            elif mode == 'read':
                item = z.getinfo(sys.argv[4])
                maximum = int(limits.get('maxReadBytes', 65536))
                if maximum < 0 or maximum > CHUNK or item.file_size > maximum:
                    raise ValueError('Entry exceeds bounded-read limit')
                with z.open(item) as source:
                    data = source.read(maximum + 1)
                if len(data) > maximum:
                    raise ValueError('Entry exceeds bounded-read limit')
                result = {'dataBase64': base64.b64encode(data).decode('ascii')}
            elif mode != 'inspect':
                raise ValueError('Unsupported operation')
        assert_unchanged(z)
        z._rg_source.close()
        print(json.dumps(result, ensure_ascii=True))
    except Exception as exc:
        print(str(exc), file=sys.stderr)
        sys.exit(1)
