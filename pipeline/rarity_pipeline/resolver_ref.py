"""Reference resolver (exact + typo stages) used to compute golden expectations.

The shipped TypeScript resolver adds one more stage (phonetic sound-alike matching) that runs only
when every stage here has failed, so every *definitive* answer here must match the TS resolver.
"""

from __future__ import annotations

from .normalize import damerau_levenshtein, fuzzy_budget, normalize


def resolve(text: str, pack: dict) -> dict:
    key = normalize(text)
    if not key:
        return {"kind": "unresolved"}
    pool = pack["_index"]["pool"]
    if key in pool:
        ids = pool[key]
        return {"kind": "entity", "id": ids[0]} if len(ids) == 1 else {"kind": "ambiguous", "ids": ids}
    if key in pack["_index"]["decoy"]:
        return {"kind": "decoy", "label": pack["_index"]["decoy"][key]}
    if key in pack["_index"]["policy"]:
        return {"kind": "policy", "label": pack["_index"]["policy"][key]}
    compact = key.replace(" ", "")
    budget = fuzzy_budget(len(compact))
    if budget == 0:
        return {"kind": "unresolved"}
    best: dict[str, int] = {}
    for k, ids in pool.items():
        d = damerau_levenshtein(compact, k.replace(" ", ""))
        if d <= budget:
            for i in ids:
                if d < best.get(i, 99):
                    best[i] = d
    if not best:
        return {"kind": "unresolved_or_phonetic"}
    d1 = min(best.values())
    top = sorted(i for i, d in best.items() if d == d1)
    if len(top) == 1:
        return {"kind": "entity", "id": top[0], "fuzzy": True}
    if len(top) <= 3:
        return {"kind": "ambiguous", "ids": top}
    return {"kind": "unresolved"}


def build_index(pack: dict) -> dict:
    pool: dict[str, list[str]] = {}
    for e in pack["entities"]:
        for k in e["keys"]:
            pool.setdefault(k, []).append(e["id"])
    decoy = {k: d["label"] for d in pack["decoys"] for k in d["keys"]}
    policy = {k: p["label"] for p in pack["policy"] for k in p["keys"]}
    return {"pool": {k: sorted(v) for k, v in pool.items()}, "decoy": decoy, "policy": policy}
