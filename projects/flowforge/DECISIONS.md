# December 28, 2026 · Local acceptance milestone

The first workflow targets agency coordinators who copy issues between tools. Prioritize a recoverable handoff over connector breadth. A local title model proposes assignments and operators own approval. Preserve one initial handoff per source issue, even if a webhook sender changes its delivery ID. Reopening a source issue does not create new work in this version.

Model, frontend and browser acceptance were separate tasks. Integration tests exercise the server independently of the UI. The benchmark is zero duplicate tickets across 100 local replays after notification failure. Test concurrent duplicate approvals as well. Reject stale approvals instead of silently overwriting the operator's choice.

Provider test workspaces are unavailable. The local fixture cannot validate network timeouts, real credentials, provider quotas or production security. Treat a remote result without confirmation as unknown until reconciled.
