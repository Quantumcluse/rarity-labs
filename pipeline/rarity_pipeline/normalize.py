"""Text normalisation shared (by specification and golden fixtures) with web/src/engine/normalize.ts.

Rules, applied in order:
 1. Unicode NFKD, then drop combining marks (accents):  Côte -> Cote
 2. lowercase
 3. '&' -> ' and '
 4. apostrophes and full stops are deleted (joining):   d'Ivoire -> divoire, U.S. -> us
 5. every other non [a-z0-9] character becomes a space
 6. collapse whitespace, trim
 7. a leading article 'the ' is removed
"""

from __future__ import annotations

import re
import unicodedata

_APOS = re.compile(r"['’‘`´.]")
_NON_ALNUM = re.compile(r"[^a-z0-9]+")


def normalize(text: str) -> str:
    s = unicodedata.normalize("NFKD", text)
    s = "".join(ch for ch in s if not unicodedata.combining(ch))
    s = s.lower().replace("&", " and ")
    s = _APOS.sub("", s)
    s = _NON_ALNUM.sub(" ", s).strip()
    if s.startswith("the "):
        s = s[4:]
    return s


def damerau_levenshtein(a: str, b: str) -> int:
    """Optimal string alignment distance (adjacent transpositions count as one edit)."""
    la, lb = len(a), len(b)
    if la == 0:
        return lb
    if lb == 0:
        return la
    prev2 = None
    prev = list(range(lb + 1))
    for i in range(1, la + 1):
        cur = [i] + [0] * lb
        for j in range(1, lb + 1):
            cost = 0 if a[i - 1] == b[j - 1] else 1
            cur[j] = min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost)
            if prev2 is not None and i > 1 and j > 1 and a[i - 1] == b[j - 2] and a[i - 2] == b[j - 1]:
                cur[j] = min(cur[j], prev2[j - 2] + 1)
        prev2, prev = prev, cur
    return prev[lb]


def fuzzy_budget(length: int) -> int:
    """Maximum edit distance accepted for an input of this (normalised, space-free) length."""
    if length <= 3:
        return 0
    if length <= 5:
        return 1
    if length <= 9:
        return 2
    return 3
