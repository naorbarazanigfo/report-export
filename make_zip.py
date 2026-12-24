"""Packs extension/ for the site's download link and for the Chrome Web Store. Run after every change to it."""
import json
from pathlib import Path
from shutil import copytree
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

root = Path(__file__).resolve().parent
source = root / "extension"
# The key gives every copy the same id, so installing again replaces the extension instead of adding a second one.
# The store sets its own key and wants manifest.json at the top. The download has a folder, so extracting it stays tidy.
targets = {"docs/report-export-extension.zip": "report-export-extension/", "store/chrome-web-store.zip": ""}
for target, prefix in targets.items():
    with ZipFile(root / target, "w") as archive:
        for file in sorted(f for f in source.rglob("*") if f.is_file()):
            info = ZipInfo(prefix + file.relative_to(source).as_posix(), (2026, 1, 1, 0, 0, 0))
            info.compress_type = ZIP_DEFLATED
            data = file.read_bytes()
            if file.name == "manifest.json" and not prefix:
                manifest = json.loads(data)
                del manifest["key"]
                data = json.dumps(manifest, ensure_ascii=False, indent=2).encode()
            archive.writestr(info, data)

# The office installs from this folder on the network, so it changes only when a version is packed
copytree(source, root / "report-export-extension", dirs_exist_ok=True)
