#!/usr/bin/env python3
"""Normalize fully transparent PNG pixels for consistent GPU compositing."""

from __future__ import annotations

import argparse
import shutil
from pathlib import Path

from PIL import Image


parser = argparse.ArgumentParser()
parser.add_argument("input", type=Path)
parser.add_argument("output", type=Path)
args = parser.parse_args()

source_path = args.input.resolve()
output_path = args.output.resolve()
output_path.parent.mkdir(parents=True, exist_ok=True)

with Image.open(source_path) as source:
    has_alpha = "A" in source.getbands() or "transparency" in source.info
    if not has_alpha:
        shutil.copyfile(source_path, output_path)
    else:
        image = source.convert("RGBA")
        pixels = bytearray(image.tobytes())
        for offset in range(0, len(pixels), 4):
            if pixels[offset + 3] == 0:
                pixels[offset] = 0
                pixels[offset + 1] = 0
                pixels[offset + 2] = 0
        image.frombytes(bytes(pixels))
        image.save(output_path, format="PNG", optimize=True)
