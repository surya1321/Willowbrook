import hashlib
import hmac
import http.client
import json
import secrets
import sqlite3
import tempfile
import threading
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from server import server, Workspace


class Integration(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.db = Path(tmp.name) / 'workspace.sqlite3'
        self.secret = secrets.token_bytes(32)
        self.http = server(self.db, self.secret)
        threading.Thread(target=self.http.serve_forever, args=(0.03,), daemon=True).start()
        self.addCleanup(self.http.server_close)
        self.addCleanup(self.http.shutdown)
        self.issue = {'action': 'opened', 'repository': {'full_name': 'demo/shop'},
                      'issue': {'number': 24, 'title': 'Checkout page overlaps on mobile'}}

    def request(self, path, body=None, headers=None):
        c = http.client.HTTPConnection('127.0.0.1', self.http.server_port, timeout=5)
        try:
            c.request('GET' if body is None else 'POST', path, body,
                      {'X-FlowForge': 'local'} if headers is None else headers)
            response = c.getresponse()
            return response.status, json.load(response)
        finally:
            c.close()

    def hook(self, tamper=False):
        raw = json.dumps(self.issue).encode()
        signature = hmac.new(self.secret, raw, hashlib.sha256).hexdigest()
        return self.request('/hooks/github', raw + (b' ' if tamper else b''), {
            'X-GitHub-Event': 'issues', 'X-Hub-Signature-256': 'sha256=' + signature})

    def act(self, op, **data):
        return self.request('/api/runs/1/' + op, json.dumps(data))

    def effects(self):
        c = sqlite3.connect(self.db)
        try:
            return [(p, json.loads(v)) for p, v in c.execute('SELECT provider,payload FROM effects ORDER BY rowid')]
        finally:
            c.close()

    def test_access(self):
        self.assertEqual(self.hook(True)[0], 401)
        self.issue['repository']['full_name'] = 'other/shop'
        self.assertEqual(self.hook()[0], 403)
        self.assertEqual(self.request('/api/runs', headers={})[0], 403)
        self.assertEqual(self.request('/api/demo', '{}', {'Host': 'other'})[0], 403)
        self.assertEqual(self.request('/api/runs'), (200, []))
        with self.assertRaises(ValueError):
            Workspace(self.db, secrets.token_bytes(32), 'other/repo')

    def test_replay_and_recovery(self):
        self.assertEqual(self.hook()[1]['team'], 'Frontend')
        self.assertEqual(self.act('sync')[0], 409)
        self.assertEqual(self.act('approve', team='bad')[0], 400)
        self.assertEqual(self.effects(), [])
        failed = self.act('approve', team='Billing', fail=True)[1]
        self.assertEqual(failed['state'], 'failed')
        for _ in range(100):
            self.assertEqual(self.hook(), (200, failed))
        self.assertEqual(len(self.effects()), 1)
        self.http.store = Workspace(self.db, self.secret, 'demo/shop')
        self.assertEqual(self.request('/api/runs')[1], [failed])
        self.assertEqual(self.act('retry')[1]['state'], 'sent')
        self.assertEqual(self.act('retry')[0], 409)
        self.assertEqual(self.act('sync')[1]['state'], 'synced')
        self.assertEqual(self.act('sync')[0], 409)
        effects = self.effects()
        self.assertEqual([k for k, _ in effects], ['jira','slack','jira-transition','github'])
        self.assertEqual(effects[0][1]['fields']['labels'], ['Billing'])
        self.assertEqual(effects[1][1], {'channel':'billing','text':'FF-1 ready'})
        self.assertEqual(effects[-1][1], {'issue':'demo/shop#24','state':'closed'})

    def test_concurrent_delivery_and_approval(self):
        with ThreadPoolExecutor(4) as pool:
            ids = list(pool.map(lambda _: self.hook()[1]['id'], range(4)))
            self.assertEqual(ids, [1]*4)
            codes = list(pool.map(lambda _: self.act('approve', team='Platform')[0], range(4)))
            self.assertEqual(sorted(codes), [200,409,409,409])
        self.assertEqual(len(self.effects()), 2)

    def test_rejected_run_stays_closed(self):
        self.hook()
        self.assertEqual(self.act('reject')[1]['state'], 'rejected')
        self.assertEqual(self.act('approve', team='Billing')[0], 409)
        self.assertEqual(self.effects(), [])
