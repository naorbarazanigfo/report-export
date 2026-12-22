"""Packs extension/ for the site's download link and for the Chrome Web Store. Run after every change to it."""
import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

root = Path(__file__).resolve().parent
source = root / "extension"
# The site shows this number in the install guide
version = json.loads((source / "manifest.json").read_text(encoding="utf-8"))["version"]
(root / "docs" / "version.js").write_text(f'"use strict";\n// Written by make_zip.py\nconst EXTENSION_VERSION = "{version}";\n', encoding="utf-8", newline="\n")
# The store wants manifest.json at the top. The download has a folder, so extracting it stays tidy.
targets = {"docs/report-export-extension.zip": "report-export-extension/", "store/chrome-web-store.zip": ""}
for target, prefix in targets.items():
    with ZipFile(root / target, "w") as archive:
        for file in sorted(f for f in source.rglob("*") if f.is_file()):
            info = ZipInfo(prefix + file.relative_to(source).as_posix(), (2026, 1, 1, 0, 0, 0))
            info.compress_type = ZIP_DEFLATED
            archive.writestr(info, file.read_bytes())
