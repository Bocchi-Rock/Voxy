"""Copy chat-viewer.html into the extension, then make the release zip. Run: python build.py"""
import json
import shutil
from pathlib import Path

root = Path(__file__).parent
html = (root / "chat-viewer.html").read_text(encoding="utf-8")
(root / "extension" / "viewer.js").write_text(
    "window.__igViewerTemplate = " + json.dumps(html) + ";\n", encoding="utf-8")

version = json.loads((root / "extension" / "manifest.json").read_text(encoding="utf-8"))["version"]
(root / "dist").mkdir(exist_ok=True)
shutil.make_archive(str(root / "dist" / f"voxy-{version}"), "zip", root / "extension")
print("Built version", version)
