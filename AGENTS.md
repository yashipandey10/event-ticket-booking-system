# Contributor and agent instructions

- Work on one reviewable behavior at a time. Use [requirements](docs/requirements.md) for acceptance criteria, [architecture](docs/architecture.md) for system boundaries, and [decisions](docs/decisions.md) for approved assumptions.
- For each testable behavior, write focused tests first and verify that they fail for the intended reason. Stop for RED review; after approval, create the genuine RED commit before implementation.
- Implement the minimum that passes. Run focused and regression tests, then stop for GREEN review. After approval, create a separate GREEN commit. Refactor only for a concrete improvement; rerun tests and create a separate REFACTOR commit after approval when warranted.
- Keep RED commits in the local history. Push only after the corresponding GREEN or REFACTOR stage passes and the user approves the push. Never squash or rewrite the development history. Never fabricate failures, results, or refactors.
- Get explicit approval before committing, pushing, deploying, or running destructive commands. Suggest descriptive Conventional Commit messages. Include `Co-authored-by: OpenCode <AI@users.noreply.github.com>` in OpenCode-assisted commits and credit ChatGPT or other AI tools where they contributed.
- Keep feature logic in `apps/api` and `apps/web`, following local conventions. Prefer simple, readable code and existing patterns. Enforce authorization on the server, store INR as integer paise, and preserve inventory and booking invariants through guarded writes and transactions.
- Record actual checks and evidence in the traceability checklist. Mark a requirement complete only after implementation and verification. Report skipped or blocked checks accurately.
- Never expose or commit credentials. Preserve original assessment-related exports in root `prompts/`; only explicitly permitted sensitive-information redactions are allowed. The candidate writes their own reflection for **My AI Usage**.
