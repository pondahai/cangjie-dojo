#!/usr/bin/env python3
"""
Build js-dos v8 (.jsdos) static bundles for all verified DOS programs
in cbflabs-font-archeology.
"""
import os
import shutil
import zipfile

REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
WEB_DIR = os.path.join(REPO_ROOT, "web")
BUNDLES_DIR = os.path.join(WEB_DIR, "bundles")
ASSETS_DIR = os.path.join(WEB_DIR, "assets")
os.makedirs(BUNDLES_DIR, exist_ok=True)
os.makedirs(ASSETS_DIR, exist_ok=True)

SCG_DIR = os.path.join(REPO_ROOT, "src", "mingzhu-scg")
BIN_DIR = os.path.join(REPO_ROOT, "bin", "testfont2010")

DOSBOX_CONF_TEMPLATE = """[sdl]
autolock=false

[dosbox]
machine=svga_s3
memsize=16

[cpu]
core=auto
cputype=auto
cycles=auto

[autoexec]
@echo off
mount c .
c:
{commands}
"""

BUNDLES = [
    (
        "scg_demo.jsdos",
        SCG_DIR,
        ["SCG.EXE", "SCGDEMO.EXE", "DISP24.EXE"],
        "SCG.EXE\nSCGDEMO.EXE",
    ),
    (
        "scg_disp24.jsdos",
        SCG_DIR,
        ["SCG.EXE", "DISP24.EXE", "SCGDEMO.EXE"],
        "SCG.EXE\nDISP24.EXE",
    ),
    (
        "abv.jsdos",
        BIN_DIR,
        ["ABV.EXE"],
        "ABV.EXE",
    ),
    (
        "demo1.jsdos",
        BIN_DIR,
        ["DEMO1.EXE"],
        "DEMO1.EXE",
    ),
    (
        "demo.jsdos",
        BIN_DIR,
        ["DEMO.EXE"],
        "DEMO.EXE",
    ),
    (
        "cga.jsdos",
        BIN_DIR,
        ["CGA.EXE", "CGB.EXE"],
        "CGA.EXE",
    ),
]


def main():
    for bundle_name, src_dir, files, cmds in BUNDLES:
        out_path = os.path.join(BUNDLES_DIR, bundle_name)
        conf = DOSBOX_CONF_TEMPLATE.format(commands=cmds)
        with zipfile.ZipFile(out_path, "w", compression=zipfile.ZIP_DEFLATED) as zf:
            zf.writestr(".jsdos/dosbox.conf", conf)
            for fn in files:
                fp = os.path.join(src_dir, fn)
                if not os.path.exists(fp):
                    raise FileNotFoundError(fp)
                zf.write(fp, arcname=fn)
        sz = os.path.getsize(out_path)
        print(f"Built {bundle_name:20s} ({sz:>8,d} B)")

    # Copy visual assets for the Gallery/Docs tab
    for png in ("mingzhu_showcase.png", "size_comparison.png"):
        src = os.path.join(REPO_ROOT, "demo", "python", "output", png)
        if os.path.exists(src):
            shutil.copy2(src, os.path.join(ASSETS_DIR, png))
            print(f"Copied asset {png}")


if __name__ == "__main__":
    main()
