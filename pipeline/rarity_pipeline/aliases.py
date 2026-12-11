"""Alias index for pool-scoped entity resolution, plus decoy and policy lists, with validators."""

from __future__ import annotations

import csv
from dataclasses import dataclass

from .kb import Entity
from .normalize import damerau_levenshtein, fuzzy_budget, normalize
from .paths import CURATED

MIN_KEY_LEN = 3


@dataclass
class AliasIndex:
    keys: dict[str, list[str]]  # normalised key -> entity ids (len > 1 = ambiguous)
    per_entity: dict[str, list[str]]
    dropped: list[tuple[str, str, str]]  # (iso, raw alias, reason)
    decoys: list[dict]
    policy: list[dict]


def _read(path) -> list[dict]:
    with open(path, encoding="utf-8") as f:
        return list(csv.DictReader(f))


def _keep(key: str) -> str | None:
    if len(key.replace(" ", "")) < MIN_KEY_LEN:
        return "shorter than 3 letters"
    tokens = key.split()
    if all(len(t) == 1 for t in tokens):
        return "spelled-out initialism"
    if any(ch.isdigit() for ch in key):
        return "contains digits"
    return None


def build_alias_index(entities: list[Entity]) -> AliasIndex:
    curated = _read(CURATED / "aliases.csv")
    removed = {(r["iso3"], normalize(r["alias"])) for r in _read(CURATED / "alias_removals.csv")}
    per_entity: dict[str, set[str]] = {e.iso3: set() for e in entities}
    display_owner: dict[str, str] = {}
    dropped = []
    for e in entities:
        display_owner[normalize(e.name)] = e.iso3
        for raw, src in e.alias_sources.items():
            key = normalize(raw)
            if (e.iso3, key) in removed:
                dropped.append((e.iso3, raw, "curated removal"))
                continue
            why = _keep(key) if src not in ("display name",) else None
            if why:
                dropped.append((e.iso3, raw, why))
                continue
            per_entity[e.iso3].add(key)
    for r in curated:  # curated aliases may be short (e.g. "uk", "usa")
        per_entity[r["iso3"]].add(normalize(r["alias"]))

    keys: dict[str, list[str]] = {}
    for iso, ks in per_entity.items():
        for k in ks:
            keys.setdefault(k, []).append(iso)
    # a display name always identifies its own entity (e.g. "guinea", "niger", "dominica")
    for k, owner in display_owner.items():
        if k in keys and len(keys[k]) > 1:
            for iso in keys[k]:
                if iso != owner:
                    per_entity[iso].discard(k)
                    dropped.append((iso, k, f"display name of {owner}"))
            keys[k] = [owner]
    keys = {k: sorted(v) for k, v in sorted(keys.items())}

    decoys = []
    for r in _read(CURATED / "decoys.csv"):
        decoys.append(
            {"label": r["label"], "kind": r["kind"], "keys": sorted({normalize(k) for k in r["keys"].split(";") if k.strip()})}
        )
    policy = []
    for r in _read(CURATED / "policy_exclusions.csv"):
        policy.append(
            {"label": r["label"], "reason": r["reason"], "keys": sorted({normalize(k) for k in r["keys"].split(";") if k.strip()})}
        )
    return AliasIndex(keys, {k: sorted(v) for k, v in per_entity.items()}, dropped, decoys, policy)


def validate_alias_index(idx: AliasIndex) -> list[str]:
    """Errors that must block the build."""
    errors = []
    pool_keys = set(idx.keys)
    compact_pool = {k.replace(" ", ""): k for k in pool_keys}
    seen: dict[str, str] = {}
    for kind, items in (("decoy", idx.decoys), ("policy", idx.policy)):
        for item in items:
            for k in item["keys"]:
                if k in pool_keys:
                    errors.append(f"{kind} key '{k}' ({item['label']}) is also an alias of {idx.keys[k]}")
                if k in seen:
                    errors.append(f"key '{k}' listed twice ({seen[k]} and {item['label']})")
                seen[k] = item["label"]
                if kind == "decoy":
                    # a decoy must never capture a reasonable typo of a real pool answer
                    ck = k.replace(" ", "")
                    budget = fuzzy_budget(len(ck))
                    for pk_compact, pk in compact_pool.items():
                        if damerau_levenshtein(ck, pk_compact) <= budget:
                            errors.append(f"decoy key '{k}' is within typo distance of pool alias '{pk}'")
    return errors
