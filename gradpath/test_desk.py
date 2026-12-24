import json
import subprocess
from datetime import date
import pytest

import desk

TODAY = date(2027, 1, 1)
CSV = '\ufeff' + ','.join(desk.FIELDS) + '\r\n"University, A",CS,Main,5000.01,2027-01-03,Confirmed,https://example.org\r\nB,IT,West,Unknown,2027-01-02,Prior cycle,\r\n'


@pytest.fixture
def db(tmp_path):
    connection = desk.connect(tmp_path / "desk.db")
    desk.update(connection, dict(csv=CSV, cap="5000"))
    yield connection
    connection.close()


def test_hierarchy_and_priority(db):
    a, b = desk.plan(db, TODAY)["rows"]
    assert a["urgent"] and a["days"] == 2 and a["budget"] == "$0.01 over budget"
    assert b["days"] is None and b["cost"] is None and b["risk"]
    assert b["action"] == "Verify annual cost"
    assert a["urls"] == ["https://example.org"]
    for name in desk.TEAM:
        for _ in range(len(desk.TEAM)):
            name = desk.TEAM.get(name, name)
        assert name == "Owner"


@pytest.mark.parametrize("bad", ["", "wrong", CSV + CSV.splitlines()[1], CSV.replace("5000.01", "-3")])
def test_bad_csv_rolls_back(db, bad):
    before = desk.plan(db, TODAY)
    with pytest.raises(ValueError):
        desk.update(db, dict(csv=bad, cap="100"))
    assert before == desk.plan(db, TODAY)


def test_history_reopen_and_reimport(db, tmp_path):
    key = desk.plan(db, TODAY)["rows"][0]["id"]
    with pytest.raises(ValueError):
        desk.update(db, dict(id=key, stage="Blocked"))
    desk.update(db, dict(id=key, stage="Blocked", note="Missing transcript"))
    db.close()
    other = desk.connect(tmp_path / "desk.db")
    desk.update(other, dict(csv=CSV, cap="0"))
    assert desk.plan(other, TODAY)["rows"][0]["stage"] == "Blocked"
    desk.update(other, dict(csv=CSV.replace("5000.01", "0"), cap="0"))
    current = desk.plan(other, TODAY)
    assert current["rows"][0]["stage"] == "To review"
    assert current["rows"][0]["risk"] is False
    assert "Missing transcript" in desk.markdown(current)
    other.close()


def test_actual_willowbrook_handoff(db):
    source = """const {run}=require('./office.cjs')
run(JSON.parse(require('fs').readFileSync(0,'utf8'))).then(r=>{
 if(!r.messages.length) process.exit(1)
})"""
    payload = desk.brief(desk.plan(db, TODAY))
    assert "2 days left" in payload["updates"]["Admissions"]
    subprocess.run(["node", "-e", source], input=json.dumps(payload), text=True,
                   cwd=desk.ROOT.parent, check=True, timeout=20)
