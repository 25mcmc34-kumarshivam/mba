"""Sync the practice question files from try two/website_json into the portal.

- Copies each questions/*.json into portal/data/questions/ (the importer reads that folder).
- Copies each public/questions/<folder>/ into portal/public/questions/<folder>/ (only missing files).
- Writes portal/data/practice-sync-manifest.json: for every file, its hash, row count, the ids it
  contributed and when, so every copy is on record.
- Run again after the other chat adds questions: only new ids are reported as added; unchanged
  rows are left alone (the importer upserts by id).
Origin of the copied rows is set to "Slot practice" so the practice page can filter them.
"""
import hashlib, json, os, shutil, sys, datetime
sys.stdout.reconfigure(encoding='utf-8')

SRC = 'C:/Users/kumar/Downloads/Telegram Desktop/mba/try two/website_json'
PORTAL = 'C:/Users/kumar/Downloads/Telegram Desktop/mba/portal'
DST_DATA = os.path.join(PORTAL, 'data', 'questions')
DST_PUB = os.path.join(PORTAL, 'public', 'questions')
MANIFEST = os.path.join(PORTAL, 'data', 'practice-sync-manifest.json')

def sha(path):
    return hashlib.sha256(open(path, 'rb').read()).hexdigest()

manifest = json.load(open(MANIFEST, encoding='utf-8')) if os.path.exists(MANIFEST) else {'files': {}}
known_ids = set()
for f, info in manifest['files'].items():
    known_ids.update(info.get('ids', []))

added_total = 0
now = datetime.datetime.now().isoformat(timespec='seconds')
for src in sorted(os.listdir(os.path.join(SRC, 'questions'))):
    if not src.endswith('.json'): continue
    spath = os.path.join(SRC, 'questions', src)
    rows = json.load(open(spath, encoding='utf-8'))
    for r in rows:
        r['origin'] = 'Slot practice'
        r['set'] = r.get('set', '').replace('Self-made', 'Slot practice').replace('practice ·', 'practice ·', 1)
    ids = [r['id'] for r in rows]
    new_ids = [i for i in ids if i not in known_ids]
    dst = os.path.join(DST_DATA, src)
    json.dump(rows, open(dst, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    added_total += len(new_ids)
    manifest['files'][src] = {'source': spath, 'sha256': sha(spath), 'rows': len(rows),
                              'ids': ids, 'new_ids_this_sync': len(new_ids), 'copied_at': now}
    known_ids.update(ids)

# images: copy only files that are not already in the portal
copied = 0
src_pub = os.path.join(SRC, 'public', 'questions')
for folder in sorted(os.listdir(src_pub)):
    fdir = os.path.join(src_pub, folder)
    os.makedirs(os.path.join(DST_PUB, folder), exist_ok=True)
    for name in os.listdir(fdir):
        d = os.path.join(DST_PUB, folder, name)
        if not os.path.exists(d):
            shutil.copy2(os.path.join(fdir, name), d); copied += 1

manifest['last_sync'] = now
manifest['images_copied_this_sync'] = copied
json.dump(manifest, open(MANIFEST, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('files', len(manifest['files']), '| new questions this sync:', added_total, '| images copied:', copied)
