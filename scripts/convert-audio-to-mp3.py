#!/usr/bin/env python3
"""Recursively convert project audio assets to MP3 with ffmpeg."""

from __future__ import annotations

import argparse
import shutil
import subprocess
import sys
from collections import Counter
from pathlib import Path


SUPPORTED_EXTENSIONS = {
    ".aac",
    ".aif",
    ".aiff",
    ".flac",
    ".m4a",
    ".oga",
    ".ogg",
    ".opus",
    ".wav",
    ".webm",
}


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Recursively convert audio files to MP3 while keeping the source files.",
    )
    parser.add_argument(
        "input",
        nargs="?",
        default="public/assets/audio",
        type=Path,
        help="Audio directory to scan (default: public/assets/audio)",
    )
    parser.add_argument(
        "--quality",
        type=int,
        default=2,
        choices=range(0, 10),
        metavar="0-9",
        help="LAME VBR quality; 0 is highest and 9 is lowest (default: 2)",
    )
    parser.add_argument(
        "--overwrite",
        action="store_true",
        help="Replace MP3 files that already exist",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Print planned conversions without creating files",
    )
    return parser.parse_args()


def find_sources(input_directory: Path) -> list[Path]:
    return sorted(
        path
        for path in input_directory.rglob("*")
        if path.is_file() and path.suffix.lower() in SUPPORTED_EXTENSIONS
    )


def check_output_collisions(sources: list[Path]) -> None:
    outputs = [source.with_suffix(".mp3") for source in sources]
    collisions = [path for path, count in Counter(outputs).items() if count > 1]
    if collisions:
        formatted = "\n".join(f"  - {path}" for path in collisions)
        raise RuntimeError(f"Multiple source files would produce the same MP3:\n{formatted}")


def convert(ffmpeg: str, source: Path, output: Path, quality: int) -> None:
    temporary_output = output.with_name(f".{output.stem}.tmp.mp3")
    try:
        subprocess.run(
            [
                ffmpeg,
                "-hide_banner",
                "-loglevel",
                "error",
                "-y",
                "-i",
                str(source),
                "-map_metadata",
                "0",
                "-vn",
                "-codec:a",
                "libmp3lame",
                "-q:a",
                str(quality),
                str(temporary_output),
            ],
            check=True,
        )
        temporary_output.replace(output)
    finally:
        temporary_output.unlink(missing_ok=True)


def main() -> int:
    args = parse_args()
    input_directory = args.input.resolve()
    if not input_directory.is_dir():
        print(f"Audio directory does not exist: {input_directory}", file=sys.stderr)
        return 2

    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        print("ffmpeg was not found in PATH. Install it with: brew install ffmpeg", file=sys.stderr)
        return 2

    sources = find_sources(input_directory)
    if not sources:
        print(f"No supported audio files found under {input_directory}")
        return 0

    try:
        check_output_collisions(sources)
    except RuntimeError as error:
        print(error, file=sys.stderr)
        return 2

    converted = 0
    skipped = 0
    failed = 0
    for source in sources:
        output = source.with_suffix(".mp3")
        relative_source = source.relative_to(input_directory)
        relative_output = output.relative_to(input_directory)
        if output.exists() and not args.overwrite:
            print(f"SKIP    {relative_output} (already exists)")
            skipped += 1
            continue
        if args.dry_run:
            print(f"CONVERT {relative_source} -> {relative_output}")
            converted += 1
            continue
        try:
            convert(ffmpeg, source, output, args.quality)
        except subprocess.CalledProcessError as error:
            print(f"FAILED  {relative_source} (ffmpeg exit code {error.returncode})", file=sys.stderr)
            failed += 1
            continue
        print(f"WROTE   {relative_output}")
        converted += 1

    action = "planned" if args.dry_run else "converted"
    print(f"Audio conversion complete: {converted} {action}, {skipped} skipped, {failed} failed")
    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())
