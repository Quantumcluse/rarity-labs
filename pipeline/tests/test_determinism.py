"""R9 / R11: regenerating from the committed snapshots reproduces the shipped selection exactly."""

from rarity_pipeline.aliases import build_alias_index, validate_alias_index
from rarity_pipeline.build import ship
from rarity_pipeline.generator import generate
from rarity_pipeline.rarity import percentiles, tier_for


def test_generator_reproduces_shipped_challenges(kb, cfg, pack):
    pct = percentiles({e.iso3: e.median_daily_views for e in kb.entities})
    info = {e.iso3: {"pct": pct[e.iso3], "tier": tier_for(pct[e.iso3], cfg["rarity"])} for e in kb.entities}
    assert validate_alias_index(build_alias_index(kb.entities)) == []
    passed, rejected, _ = generate(kb.entities, info, cfg)
    chosen = ship(passed, cfg)  # the build's own selection: Specialist filter and difficulty scale included
    assert [c.key for c in chosen] == [ch["key"] for ch in pack["challenges"]]
    assert [c.stats["difficulty"] for c in chosen] == [ch["difficulty"] for ch in pack["challenges"]]
    # every rejected candidate records at least one reason (rejections are logged, never silent)
    assert all(c.failures for c in rejected)
    # every shipped tier matches the pack
    assert {e["id"]: e["tier"] for e in pack["entities"]} == {k: v["tier"] for k, v in info.items()}
