#!/usr/bin/env python3
"""Build deterministic multi-resolution runtime atlases from Asset Manifest textures."""

from __future__ import annotations

import argparse
import hashlib
import json
import math
from datetime import datetime, timezone
from pathlib import Path

from PIL import Image, ImageOps


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def canonical_json(value: object) -> str:
    return json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":"))


parser = argparse.ArgumentParser()
parser.add_argument("--input", default="public/assets/pals", help="Directory containing asset-manifest.json")
parser.add_argument("--sizes", default="128,256", help="Comma-separated atlas cell sizes")
args = parser.parse_args()

input_directory = Path(args.input).resolve()
public_root = input_directory.parent.parent
manifest_path = input_directory / "asset-manifest.json"
manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
texture_entries = sorted(
    (entry for entry in manifest["entries"] if entry.get("texture")),
    key=lambda entry: entry["speciesId"],
)
if not texture_entries:
    raise RuntimeError("Asset Manifest contains no textures")

cell_sizes = sorted({int(value) for value in args.sizes.split(",") if value.strip()})
if not cell_sizes or any(size < 32 or size > 512 for size in cell_sizes):
    raise RuntimeError("Atlas cell sizes must be between 32 and 512")

columns = math.ceil(math.sqrt(len(texture_entries) * 1.5))
rows = math.ceil(len(texture_entries) / columns)
padding_ratio = 1 / 64
source_records = [
    {
        "speciesId": entry["speciesId"],
        "contentHash": entry["contentHash"],
        "url": entry["texture"]["url"],
    }
    for entry in texture_entries
]
source_hash = hashlib.sha256(canonical_json(source_records).encode("utf-8")).hexdigest()

variants = []
for variant_index, cell_size in enumerate(cell_sizes):
    atlas_width = columns * cell_size
    atlas_height = rows * cell_size
    atlas = Image.new("RGBA", (atlas_width, atlas_height), (0, 0, 0, 0))
    padding = max(1, round(cell_size * padding_ratio))
    content_size = cell_size - padding * 2

    for index, entry in enumerate(texture_entries):
        source_path = public_root / entry["texture"]["url"].lstrip("/")
        with Image.open(source_path) as source:
            rgba = source.convert("RGBA")
            visible_bounds = rgba.getchannel("A").getbbox()
            if visible_bounds is None:
                raise RuntimeError(f"Texture has no visible pixels: {source_path}")
            # Normalize transparent padding at build time so the authored tier
            # diameter controls the visible Pal size instead of each source's canvas.
            portrait = ImageOps.contain(rgba.crop(visible_bounds), (content_size, content_size), Image.Resampling.LANCZOS)
        column = index % columns
        row = index // columns
        x = column * cell_size + padding + (content_size - portrait.width) // 2
        y = row * cell_size + padding + (content_size - portrait.height) // 2
        atlas.alpha_composite(portrait, (x, y))

    filename = f"texture-atlas-{cell_size}.webp"
    output_path = input_directory / filename
    atlas.save(output_path, format="WEBP", quality=90, method=6, exact=True)
    variants.append({
        "id": "compact" if variant_index == 0 else f"scale-{variant_index + 1}",
        "scale": cell_size / cell_sizes[0],
        "cellSize": cell_size,
        "url": f"/assets/pals/{filename}",
        "width": atlas_width,
        "height": atlas_height,
        "contentHash": sha256_file(output_path),
    })

entries = []
for index, entry in enumerate(texture_entries):
    column = index % columns
    row = index // columns
    u0 = (column + padding_ratio) / columns
    u1 = (column + 1 - padding_ratio) / columns
    v0 = 1 - (row + 1 - padding_ratio) / rows
    v1 = 1 - (row + padding_ratio) / rows
    entries.append({
        "speciesId": entry["speciesId"],
        "uv": [round(u0, 10), round(v0, 10), round(u1, 10), round(v1, 10)],
    })

atlas_manifest = {
    "schemaVersion": 1,
    "generatedAt": datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z"),
    "sourceHash": source_hash,
    "columns": columns,
    "rows": rows,
    "paddingRatio": padding_ratio,
    "variants": variants,
    "entries": entries,
}
(input_directory / "texture-atlas.json").write_text(
    json.dumps(atlas_manifest, ensure_ascii=False, indent=2) + "\n",
    encoding="utf-8",
)
print(f"Built {len(variants)} texture atlases for {len(entries)} Pals ({columns}x{rows} grid)")
