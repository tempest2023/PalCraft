#!/usr/bin/env python3
"""Normalize transparent UI icons to a shared canvas and safe-area ratio."""

from __future__ import annotations

import argparse
from pathlib import Path

from PIL import Image


def visible_bbox(image: Image.Image, alpha_threshold: int) -> tuple[int, int, int, int] | None:
    alpha = image.getchannel("A")
    mask = alpha.point(lambda value: 255 if value > alpha_threshold else 0)
    return mask.getbbox()


def normalize_icon(
    source: Path,
    destination: Path,
    *,
    canvas_size: int,
    content_ratio: float,
    alpha_threshold: int,
) -> None:
    with Image.open(source) as opened:
        image = opened.convert("RGBA")

    bbox = visible_bbox(image, alpha_threshold)
    if bbox is None:
        raise ValueError(f"No visible pixels found in {source}")

    left, top, right, bottom = bbox
    left = max(0, left - 2)
    top = max(0, top - 2)
    right = min(image.width, right + 2)
    bottom = min(image.height, bottom + 2)
    cropped = image.crop((left, top, right, bottom))

    target_extent = round(canvas_size * content_ratio)
    scale = min(target_extent / cropped.width, target_extent / cropped.height)
    target_size = (
        max(1, round(cropped.width * scale)),
        max(1, round(cropped.height * scale)),
    )

    # Resize premultiplied RGBA to keep antialiased edges free of dark halos.
    resized = cropped.convert("RGBa").resize(target_size, Image.Resampling.LANCZOS).convert("RGBA")
    canvas = Image.new("RGBA", (canvas_size, canvas_size), (0, 0, 0, 0))
    offset = (
        (canvas_size - resized.width) // 2,
        (canvas_size - resized.height) // 2,
    )
    canvas.alpha_composite(resized, offset)

    destination.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(destination, format="PNG", optimize=True)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input-dir", required=True, type=Path)
    parser.add_argument("--output-dir", required=True, type=Path)
    parser.add_argument("--canvas-size", type=int, default=512)
    parser.add_argument("--content-ratio", type=float, default=0.78)
    parser.add_argument("--alpha-threshold", type=int, default=16)
    args = parser.parse_args()

    if not 0 < args.content_ratio < 1:
        parser.error("--content-ratio must be between 0 and 1")
    if not 0 <= args.alpha_threshold <= 255:
        parser.error("--alpha-threshold must be between 0 and 255")

    sources = sorted(args.input_dir.glob("*.png"))
    if not sources:
        parser.error(f"No PNG files found in {args.input_dir}")

    for source in sources:
        normalize_icon(
            source,
            args.output_dir / source.name,
            canvas_size=args.canvas_size,
            content_ratio=args.content_ratio,
            alpha_threshold=args.alpha_threshold,
        )

    print(f"Normalized {len(sources)} icons into {args.output_dir}")


if __name__ == "__main__":
    main()
