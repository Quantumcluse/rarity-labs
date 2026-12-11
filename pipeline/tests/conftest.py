import json

import pytest

from rarity_pipeline.build import load_config
from rarity_pipeline.kb import load_kb
from rarity_pipeline.paths import CONTENT, FIXTURES


@pytest.fixture(scope="session")
def cfg():
    return load_config()


@pytest.fixture(scope="session")
def kb(cfg):
    return load_kb(cfg)


@pytest.fixture(scope="session")
def pack():
    return json.loads((CONTENT / "countries.v1.json").read_text(encoding="utf-8"))


@pytest.fixture(scope="session")
def fixtures():
    return {p.stem: json.loads(p.read_text(encoding="utf-8")) for p in FIXTURES.glob("*.json")}
