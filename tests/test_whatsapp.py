import io
import json
from unittest.mock import Mock

import pytest

import whatsapp


@pytest.fixture
def transport(tmp_path, monkeypatch):
    monkeypatch.chdir(tmp_path)
    work = tmp_path / "runtime/work"
    work.mkdir(parents=True)
    packet = dict(revision="abc", goal="personal", results={"QA": "blocked", "untrusted": "ok"})
    (work / "latest.json").write_text(json.dumps(packet))
    for key, value in dict(WHATSAPP_TOKEN="fake-secret", WHATSAPP_PHONE_ID="123",
                           WHATSAPP_TO="12345678901", WHATSAPP_API_VERSION="v23.0",
                           WHATSAPP_TEMPLATE="status", WHATSAPP_LANGUAGE="en_US",
                           GITHUB_RUN_ID="45", GITHUB_RUN_ATTEMPT="1", GITHUB_SHA="abc",
                           WILLOWBROOK_WHATSAPP="1").items():
        monkeypatch.setenv(key, value)
    opener = Mock()
    opener.open.return_value = io.BytesIO(b'{"messages":[{"id":"accepted"}]}')
    monkeypatch.setattr(whatsapp.urllib.request, "build_opener", lambda handler: opener)
    return opener.open


def test_template_contains_only_counts_and_run_url(transport):
    whatsapp.main()
    request = transport.call_args.args[0]
    assert request.full_url == "https://graph.facebook.com/v23.0/123/messages"
    assert request.get_header("Authorization") == "Bearer fake-secret"
    body = json.loads(request.data)
    text = body["template"]["components"][0]["parameters"][0]["text"]
    assert text == "QA blocked. Admissions 1/1 checked. https://github.com/surya1321/Willowbrook/actions/runs/45"
    assert transport.call_count == 1


@pytest.mark.parametrize("key", ["WILLOWBROOK_WHATSAPP", "GITHUB_RUN_ATTEMPT", "pause"])
def test_disabled_or_repeated(transport, monkeypatch, key):
    if key == "pause":
        whatsapp.Path("runtime/PAUSE").touch()
    else:
        monkeypatch.setenv(key, "2")
    whatsapp.main()
    transport.assert_not_called()


@pytest.mark.parametrize("key", ["WHATSAPP_TOKEN", "GITHUB_SHA", "WHATSAPP_API_VERSION"])
def test_invalid_settings_fail_closed(transport, monkeypatch, key):
    monkeypatch.delenv(key)
    with pytest.raises(SystemExit):
        whatsapp.main()
    transport.assert_not_called()


def test_ambiguous_send_is_redacted_and_never_retried(transport):
    transport.side_effect = TimeoutError("fake-secret")
    with pytest.raises(SystemExit) as exc:
        whatsapp.main()
    assert "fake-secret" not in str(exc.value)
    assert transport.call_count == 1
