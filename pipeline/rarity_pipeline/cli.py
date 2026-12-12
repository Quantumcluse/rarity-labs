"""Command-line entry point: python -m rarity_pipeline <command>."""

from __future__ import annotations

import argparse
import sys


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="rarity_pipeline")
    sub = parser.add_subparsers(dest="command", required=True)
    fetch = sub.add_parser("fetch", help="download source data and refresh committed snapshots (network)")
    fetch.add_argument("steps", nargs="*", choices=["wpp", "un", "census", "wikidata", "pageviews", "wpp_extra", "worldbank", "wikidata_extra"])
    sub.add_parser("build", help="build the content pack offline from snapshots")
    sub.add_parser("simulate", help="print the strategy simulation report for the built pack")
    args = parser.parse_args(argv)

    if args.command == "fetch":
        from .fetch import fetch_all

        fetch_all(args.steps or None)
    elif args.command == "build":
        from .build import build_all

        return build_all()
    elif args.command == "simulate":
        from .simulate import report_cli

        return report_cli()
    return 0


if __name__ == "__main__":
    sys.exit(main())
