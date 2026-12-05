"""Stage public compiled output for one-day isolated UI inspection, never publication."""
import hashlib
import json
from pathlib import Path
import shutil
import sys

role, source, destination = sys.argv[1:]
source, destination = Path(source), Path(destination)
if not (source / 'index.html').is_file():
    raise SystemExit('Compiled index.html is missing; refusing empty artifact')
limit = 300 * 1024 * 1024
files = [p for p in source.rglob('*') if p.is_file() and not p.is_symlink()]
raw_bytes = sum(p.stat().st_size for p in files)
ui_only = raw_bytes > limit
ui_extensions = {'.html', '.css', '.js', '.mjs', '.json', '.webmanifest', '.svg', '.woff', '.woff2', '.ttf', '.eot', '.ico', '.png', '.jpg', '.jpeg', '.webp', '.gif', '.avif'}
image_extensions = {'.png', '.jpg', '.jpeg', '.webp', '.gif', '.avif'}
audio_extensions = {'.wav', '.mp3', '.ogg', '.m4a', '.aac', '.flac', '.opus', '.aiff', '.aif'}
excluded, included = [], []
for path in files:
    rel = path.relative_to(source)
    if any(part.startswith('.') for part in rel.parts):
        excluded.append({'path': str(rel), 'reason': 'hidden_not_for_preview'})
        continue
    if ui_only and (path.suffix.lower() not in ui_extensions or path.suffix.lower() in audio_extensions or path.suffix.lower() in image_extensions and path.stat().st_size > 2 * 1024 * 1024):
        excluded.append({'path': str(rel), 'reason': 'ui_only_media_excluded'})
        continue
    target = destination / rel
    target.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(path, target)
    included.append({'path': str(rel), 'bytes': path.stat().st_size, 'sha256': hashlib.sha256(path.read_bytes()).hexdigest()})
staged_bytes = sum(row['bytes'] for row in included)
if staged_bytes > limit or not (destination / 'index.html').is_file():
    raise SystemExit('UI artifact exceeds300MiB or lacks index; do not upload')
manifest = {'role': role, 'raw_build_bytes': raw_bytes, 'staged_bytes': staged_bytes, 'ui_only': ui_only, 'excluded': excluded,
            'purpose': 'Isolated compiled consent UI verification; not a release. Block non-localhost network in preview browser. Dummy Amplitude key only; existing third-party frontend tags remain canonical.',
            'included': included}
encoded = json.dumps(manifest, indent=2) + '\n'
if staged_bytes + len(encoded.encode()) > limit:
    raise SystemExit('Manifest plus compiled files exceed300MiB; do not upload')
(destination / 'UI-PREVIEW-MANIFEST.json').write_text(encoded)
print(json.dumps({key: manifest[key] for key in ['role', 'raw_build_bytes', 'staged_bytes', 'ui_only', 'excluded']}, indent=2))
