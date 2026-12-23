"""Opt-in Meta WhatsApp Cloud API delivery for a public evidence run."""
import json
import os
import re
import urllib.request
from pathlib import Path

from work import NoRedirect


def summary(packet, run_id):
    if not re.fullmatch(r"[0-9]+", run_id):
        raise ValueError("Invalid GitHub run ID")
    results = packet.get("results", {})
    if not isinstance(results, dict) or not results or any(
        value not in ("ok", "blocked") for value in results.values()
    ):
        raise ValueError("Missing or malformed evidence")
    # Never include goals, downloaded text, exceptions or the private brief.
    qa = results.get("QA", "skipped")
    research = [value for key, value in results.items() if key != "QA"]
    ms = f"{research.count('ok')}/{len(research)} checked" if research else "skipped"
    return (f"QA {qa}. Admissions {ms}. "
            f"https://github.com/surya1321/Willowbrook/actions/runs/{run_id}")


def send(packet, env):
    fields = {
        "WHATSAPP_TOKEN": r"[^\s]+",
        "WHATSAPP_PHONE_ID": r"[0-9]+",
        "WHATSAPP_TO": r"[1-9][0-9]{6,14}",
        "WHATSAPP_API_VERSION": r"v[0-9]+\.[0-9]+",
        "WHATSAPP_TEMPLATE": r"[a-z0-9_]+",
        "WHATSAPP_LANGUAGE": r"[a-z]{2,3}(_[A-Z]{2})?",
    }
    for key, pattern in fields.items():
        if not re.fullmatch(pattern, env.get(key, "")):
            raise ValueError(f"Missing or invalid {key}")
    text = summary(packet, env.get("GITHUB_RUN_ID", ""))
    template = {
        "name": env["WHATSAPP_TEMPLATE"],
        "language": {"code": env["WHATSAPP_LANGUAGE"]},
        "components": [{"type": "body", "parameters": [{"type": "text", "text": text}]}],
    }
    payload = dict(messaging_product="whatsapp", to=env["WHATSAPP_TO"],
                   type="template", template=template)
    endpoint = f"https://graph.facebook.com/{env['WHATSAPP_API_VERSION']}/{env['WHATSAPP_PHONE_ID']}/messages"
    request = urllib.request.Request(endpoint, json.dumps(payload).encode(), {
        "Content-Type": "application/json",
        "Authorization": "Bearer " + env["WHATSAPP_TOKEN"],
    })
    with urllib.request.build_opener(NoRedirect).open(request, timeout=20) as response:
        result = json.loads(response.read(65536))
    if not result["messages"][0]["id"]:
        raise ValueError("Missing message ID")


def main():
    if os.getenv("WILLOWBROOK_WHATSAPP") != "1" or Path("runtime/PAUSE").exists():
        return
    if os.getenv("GITHUB_RUN_ATTEMPT") != "1":
        print("Skipping repeat attempt to avoid duplicate delivery.")
        return
    try:
        packet = json.loads(Path("runtime/work/latest.json").read_text())
        if not packet.get("revision") or packet["revision"] != os.getenv("GITHUB_SHA"):
            raise ValueError("Wrong revision")
        send(packet, os.environ)
    except Exception:
        # Public logs must not contain credentials, recipient or response bodies.
        raise SystemExit("WhatsApp acceptance unconfirmed. Check configuration and provider status before retrying.") from None
    print("WhatsApp accepted the message. Delivery unconfirmed.")


if __name__ == "__main__":
    main()
