#!/usr/bin/env python3
"""
Build a 100% self-contained single-file HTML (cangjie-dojo-standalone.html)
that works directly via file:// double-click — zero server, zero external files,
zero internet, zero system Chinese fonts!
"""
import base64
import json
import os
import re

DOJO_DIR = os.path.dirname(os.path.abspath(__file__))
LIB_DIR = os.path.join(DOJO_DIR, "libmingzhu")

with open(os.path.join(LIB_DIR, "SCG.EXE"), "rb") as f:
    scg_b64 = base64.b64encode(f.read()).decode("ascii")

with open(os.path.join(LIB_DIR, "cj5_map.json"), "r", encoding="utf-8") as f:
    cj5_json = f.read().strip()

with open(os.path.join(LIB_DIR, "libmingzhu.js"), "r", encoding="utf-8") as f:
    lib_js = f.read()

with open(os.path.join(LIB_DIR, "mz-text.js"), "r", encoding="utf-8") as f:
    mz_js = f.read()

with open(os.path.join(DOJO_DIR, "index.html"), "r", encoding="utf-8") as f:
    html = f.read()

# Strip ES module export/import keywords so everything runs in a classic <script> (works on file://!)
lib_js_classic = re.sub(r"^\s*export\s+(const|class|function)\s+", r"\1 ", lib_js, flags=re.M)
mz_js_classic = re.sub(r"^\s*import\s+.*?;\s*$", "", mz_js, flags=re.M)
mz_js_classic = re.sub(r"^\s*export\s+(const|class|function)\s+", r"\1 ", mz_js_classic, flags=re.M)

# Extract the inline app script body from index.html
m = re.search(r'<script type="module">(.*?)</script>', html, re.S)
if not m:
    raise RuntimeError("Could not find <script type=\"module\"> in index.html")
app_js = m.group(1)
app_js = re.sub(r"^\s*import\s+.*?;\s*$", "", app_js, flags=re.M)

# Replace async MingzhuRuntime.init("./libmingzhu") with synchronous embedded data init
app_js = app_js.replace(
    'rt = await MingzhuRuntime.init("./libmingzhu");',
    'rt = initEmbeddedMingzhu();'
)

embedded_loader = f"""
const __EMBEDDED_SCG_B64__ = "{scg_b64}";
const __EMBEDDED_CJ5_MAP__ = {cj5_json};

function initEmbeddedMingzhu() {{
  const binStr = atob(__EMBEDDED_SCG_B64__);
  const bytes = new Uint8Array(binStr.length);
  for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);
  const font = MingzhuFont.fromBuffer(bytes);
  const rt = new MingzhuRuntime(font, __EMBEDDED_CJ5_MAP__);
  window.__MINGZHU_RT__ = rt;
  return rt;
}}
"""

combined_script = "<script>\n(function() {\n" + lib_js_classic + "\n" + mz_js_classic + "\n" + embedded_loader + "\n" + app_js + "\n})();\n</script>"

standalone_html = html[:m.start()] + combined_script + html[m.end():]
# Update title slightly
standalone_html = standalone_html.replace(
    "<title>Cangjie Dojo — Mingzhu Dynamic Font Engine</title>",
    "<title>Cangjie Dojo (Standalone Single-File HTML) — Mingzhu SCG</title>"
)

out_path = os.path.join(DOJO_DIR, "cangjie-dojo-standalone.html")
with open(out_path, "w", encoding="utf-8") as f:
    f.write(standalone_html)

print(f"Built {out_path} ({os.path.getsize(out_path):,d} bytes / {os.path.getsize(out_path)/1024:.1f} KB)")
