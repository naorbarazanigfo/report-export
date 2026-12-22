"""Packs the extension folder into the file the site offers for download. Run after every change to extension/."""
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

root = Path(__file__).resolve().parent
with ZipFile(root / "docs" / "report-export-extension.zip", "w") as archive:
    for file in sorted((root / "extension").iterdir()):
        info = ZipInfo(f"report-export-extension/{file.name}", (2026, 1, 1, 0, 0, 0))
        info.compress_type = ZIP_DEFLATED
        archive.writestr(info, file.read_bytes())
