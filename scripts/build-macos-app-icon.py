#!/usr/bin/env python3
"""Build a macOS-style rounded app icon and regenerate the Tauri ICNS file."""

from __future__ import annotations

import argparse
import shutil
import subprocess
import tempfile
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageOps


def rounded_mask(size: int, radius: int, supersample: int = 4) -> Image.Image:
    """Return an antialiased rounded-square alpha mask."""
    large_size = size * supersample
    mask = Image.new("L", (large_size, large_size), 0)
    draw = ImageDraw.Draw(mask)
    draw.rounded_rectangle(
        (0, 0, large_size - 1, large_size - 1),
        radius=radius * supersample,
        fill=255,
    )
    return mask.resize((size, size), Image.Resampling.LANCZOS)


def build_icon(
    input_path: Path,
    output_path: Path,
    canvas_size: int,
    artwork_scale: float,
    corner_radius_ratio: float,
    shadow_blur: int,
    shadow_offset_y: int,
    shadow_opacity: int,
) -> None:
    if not input_path.is_file():
        raise FileNotFoundError(f"Input icon does not exist: {input_path}")
    if not 0.5 <= artwork_scale <= 1:
        raise ValueError("artwork-scale must be between 0.5 and 1")
    if not 0 < corner_radius_ratio < 0.5:
        raise ValueError("corner-radius-ratio must be between 0 and 0.5")

    artwork_size = round(canvas_size * artwork_scale)
    artwork_size -= artwork_size % 2
    radius = round(artwork_size * corner_radius_ratio)
    offset_x = (canvas_size - artwork_size) // 2
    offset_y = (canvas_size - artwork_size) // 2

    with Image.open(input_path) as source_image:
        source = ImageOps.fit(
            source_image.convert("RGBA"),
            (artwork_size, artwork_size),
            method=Image.Resampling.LANCZOS,
            centering=(0.5, 0.5),
        )

    mask = rounded_mask(artwork_size, radius)
    source_alpha = ImageChops.multiply(source.getchannel("A"), mask)
    source.putalpha(source_alpha)

    canvas = Image.new("RGBA", (canvas_size, canvas_size), (0, 0, 0, 0))

    shadow_mask = Image.new("L", canvas.size, 0)
    shadow_mask.paste(mask, (offset_x, offset_y + shadow_offset_y))
    shadow_mask = shadow_mask.filter(ImageFilter.GaussianBlur(shadow_blur))
    shadow_mask = shadow_mask.point(
        lambda alpha: round(alpha * shadow_opacity / 255)
    )
    shadow = Image.new("RGBA", canvas.size, (18, 28, 43, 0))
    shadow.putalpha(shadow_mask)
    canvas.alpha_composite(shadow)
    canvas.alpha_composite(source, (offset_x, offset_y))

    output_path.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(output_path, format="PNG", optimize=True)

    corner_alphas = [
        canvas.getpixel((0, 0))[3],
        canvas.getpixel((canvas_size - 1, 0))[3],
        canvas.getpixel((0, canvas_size - 1))[3],
        canvas.getpixel((canvas_size - 1, canvas_size - 1))[3],
    ]
    if any(corner_alphas):
        raise RuntimeError(f"Output corners are not transparent: {corner_alphas}")

    print(
        f"Built {output_path} · {canvas_size}x{canvas_size} · "
        f"artwork {artwork_size}px · radius {radius}px"
    )


def regenerate_icns(source_path: Path, icns_output: Path, project_root: Path) -> None:
    """Use the installed Tauri CLI to build an ICNS without touching other icons."""
    with tempfile.TemporaryDirectory(prefix="palcraft-macos-icon-") as temp_dir:
        generated_dir = Path(temp_dir)
        subprocess.run(
            [
                "bun",
                "run",
                "tauri",
                "icon",
                str(source_path),
                "--output",
                str(generated_dir),
            ],
            cwd=project_root,
            check=True,
        )
        generated_icns = generated_dir / "icon.icns"
        if not generated_icns.is_file():
            raise RuntimeError("Tauri did not generate icon.icns")

        icns_output.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(generated_icns, icns_output)
        print(f"Updated {icns_output}")


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--icns-output", type=Path)
    parser.add_argument("--canvas-size", type=int, default=1024)
    parser.add_argument("--artwork-scale", type=float, default=0.805)
    parser.add_argument("--corner-radius-ratio", type=float, default=0.225)
    parser.add_argument("--shadow-blur", type=int, default=16)
    parser.add_argument("--shadow-offset-y", type=int, default=12)
    parser.add_argument("--shadow-opacity", type=int, default=45)
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    project_root = Path(__file__).resolve().parents[1]
    input_path = args.input.resolve()
    output_path = args.output.resolve()

    build_icon(
        input_path=input_path,
        output_path=output_path,
        canvas_size=args.canvas_size,
        artwork_scale=args.artwork_scale,
        corner_radius_ratio=args.corner_radius_ratio,
        shadow_blur=args.shadow_blur,
        shadow_offset_y=args.shadow_offset_y,
        shadow_opacity=args.shadow_opacity,
    )

    if args.icns_output:
        regenerate_icns(
            source_path=output_path,
            icns_output=args.icns_output.resolve(),
            project_root=project_root,
        )


if __name__ == "__main__":
    main()
