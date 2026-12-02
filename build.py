#!/usr/bin/env python3
"""Assemble dist/OpenOSC-Theme-Studio.html from src/ (defaults.json comes from the firmware's own code)."""
import json, pathlib
root = pathlib.Path(__file__).parent
src = root / "src"
defaults = json.loads((root / "tools" / "defaults.json").read_text())
# colours as 0xRRGGBB ints are kept (numHex() in model.js converts)
js = "\n".join((src / f).read_text() for f in ("model.js", "render.js", "ui.js"))
js = js.replace("/*@DEFAULTS@*/{}", json.dumps(defaults, separators=(",", ":")))
html = (src / "index.template.html").read_text()
html = html.replace("/*@CSS@*/", (src / "style.css").read_text()).replace("/*@JS@*/", js.replace("</script", "<\\/script"))
out = root / "dist"
out.mkdir(exist_ok=True)
(out / "OpenOSC-Theme-Studio.html").write_text(html, encoding="utf-8")
print("built", len(html), "bytes")
