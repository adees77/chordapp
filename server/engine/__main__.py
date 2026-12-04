"""CLI: python -m engine song.mp3 [--json out.json]"""

import argparse
import json
import sys

from .analyze import analyze_file


def main() -> None:
    parser = argparse.ArgumentParser(description="Extract chords from an audio file.")
    parser.add_argument("audio")
    parser.add_argument("--json", help="write the full analysis to this file")
    parser.add_argument("--backend", default="auto", choices=["auto", "native", "crema"])
    args = parser.parse_args()

    result = analyze_file(args.audio, backend=args.backend)
    if args.json:
        with open(args.json, "w") as f:
            json.dump(result, f, indent=2)

    key = result["key"]
    print(f"Key: {key['tonic']} {key['mode']}" if key else "Key: ?", f"| {result['bpm']} BPM | {result['timeSignature']}/4 | {result['engine']}")
    if result["loop"]:
        print("Loop:", " - ".join(result["loop"]["chords"]), f"({result['loop']['coverage']:.0%} of the song)")
    for c in result["chords"]:
        print(f"{c['start']:7.2f}  {c['label']:<8} conf {c['confidence']:.2f}")


if __name__ == "__main__":
    sys.exit(main())
