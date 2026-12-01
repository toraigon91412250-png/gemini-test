#!/usr/bin/env python3
"""Build standalone index.html from src/ modules in numerical order."""
import glob
import os

ROOT = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(ROOT, "src")
OUT = os.path.join(ROOT, "index.html")

with open(os.path.join(SRC, "template.html"), "r", encoding="utf-8") as f:
    tpl = f.read()

with open(os.path.join(SRC, "00_three.min.js"), "r", encoding="utf-8") as f:
    three_js = f.read()

js_files = sorted(
    p for p in glob.glob(os.path.join(SRC, "*.js"))
    if os.path.basename(p) != "00_three.min.js"
)

parts = []
for p in js_files:
    with open(p, "r", encoding="utf-8") as f:
        parts.append(f.read().rstrip() + "\n")

app_js = "\n".join(parts)
html = tpl.replace("/*__THREE_JS__*/", three_js).replace("/*__APP_JS__*/", app_js)

with open(OUT, "w", encoding="utf-8") as f:
    f.write(html)

print(f"Built {OUT}: {len(html):,} bytes ({len(js_files)} modules)")
