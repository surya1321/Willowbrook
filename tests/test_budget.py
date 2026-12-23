import os
from pathlib import Path
import subprocess
import json
from concurrent.futures import ThreadPoolExecutor

module = json.dumps(str(Path(__file__).resolve().parents[1] / "office.cjs"))
def attempt(folder,limit):
    src = """
global.fetch=async()=>{console.log('attempt');throw Error('timeout')}
require(%s).advise('QA','verify','goal',{},{}).catch(e=>console.log(e.message))
""" % module
    return subprocess.check_output(["node", "-e", src], cwd=folder, text=True,
        env={**os.environ, "OPENAI_API_KEY":"fake", "WILLOWBROOK_DAILY_CALLS":limit})

def test_closed_by_default(tmp_path):
    for invalid in ["","0","-1","infinite","101"]:
        assert "disabled" in attempt(tmp_path,invalid)

def test_timeout_restart_and_concurrency(tmp_path):
    assert "attempt" in attempt(tmp_path,"2")
    with ThreadPoolExecutor(4) as pool:
        results=list(pool.map(lambda _:attempt(tmp_path,"2"),range(4)))
    assert sum("attempt" in x for x in results)==1
    assert sum("cap reached" in x for x in results)==3
    assert "cap reached" in attempt(tmp_path,"2")
