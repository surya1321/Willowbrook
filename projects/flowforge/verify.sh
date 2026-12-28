#!/bin/sh
set -eu
cd "$(dirname "$0")"
python -m unittest discover -v
tmp=$(mktemp -d)
FLOW_DB="$tmp/test.sqlite3" PORT=0 python server.py >"$tmp/url" 2>"$tmp/log" &
pid=$!
trap 'kill "$pid" || true; wait "$pid" 2>/dev/null || true' EXIT
for i in $(seq 1 80); do
  [ -s "$tmp/url" ] && break
  sleep 0.1
done
test -s "$tmp/url" || { cat "$tmp/log"; exit 1; }
BASE_URL="$(cat "$tmp/url")" node browser.cjs || { tail "$tmp/log"; exit 1; }
