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
    fp = sub.add_parser("fetch-pool", help="fetch familiarity signals for curated pools (network)")
    fp.add_argument("pools", nargs="*")
    bp = sub.add_parser("build-pools", help="build curated pool packs offline (all, or the named pools)")
    bp.add_argument("pools", nargs="*")
    sub.add_parser("simulate", help="print the strategy simulation report for the built pack")
    args = parser.parse_args(argv)

    if args.command == "fetch":
        from .fetch import fetch_all

        fetch_all(args.steps or None)
    elif args.command == "fetch-pool":
        from .pools import fetch_familiarity, pool_ids

        for pid in args.pools or pool_ids():
            fetch_familiarity(pid)
    elif args.command == "build-pools":
        from .pools import build_all_pools

        build_all_pools(args.pools or None)
    elif args.command == "build":
        from .build import build_all

        return build_all()
    elif args.command == "simulate":
        from .simulate import report_cli

        return report_cli()
    return 0


if __name__ == "__main__":
    sys.exit(main())
