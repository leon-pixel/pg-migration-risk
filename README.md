# pg-migration-risk

CLI that reads a Postgres migration `.sql` file and reports **lock / downtime risk** before you run it in production.

Flyway and similar tools execute SQL. They do not warn you that `CREATE INDEX` without `CONCURRENTLY` will block writes, or that `ALTER COLUMN ... TYPE` may rewrite a hot table. This tool fills that gap with static heuristics you can run in CI.

## Install

```bash
npm install
npm run check -- fixtures/risky.sql
```

Node 20+.

## Usage

```bash
# Human report
npm run check -- fixtures/risky.sql

# JSON for CI
npm run build && node dist/cli.js check --json fixtures/safe.sql
```

### Exit codes

| Code | Meaning |
|------|---------|
| `0` | No warnings or failures |
| `1` | Warnings only |
| `2` | At least one high-risk finding |

## What it flags (v0.1)

High risk (`fail`):
- `DROP TABLE` / `DROP COLUMN`
- `ALTER COLUMN ... TYPE`
- `CREATE INDEX` without `CONCURRENTLY`
- `ADD FOREIGN KEY` / FK constraints
- `TRUNCATE`, `VACUUM FULL`, non-concurrent `REINDEX`

Warnings (`warn`):
- `NOT NULL` without a careful default path
- `ADD COLUMN` with non-null default (version-dependent cost)
- Explicit exclusive `LOCK`, `DISABLE TRIGGER`

Each finding includes a short mitigation tip.

## Example

```text
[FAIL] CREATE_INDEX_BLOCKING  (statement #2)
  CREATE INDEX without CONCURRENTLY blocks writes for the duration
  tip: Use CREATE INDEX CONCURRENTLY (cannot run inside a transaction block)
```

## Limits

- Static pattern matching, not a full SQL planner
- Does not connect to your database yet (live table-size estimates are a later milestone)
- Heuristics can false-positive; treat output as review aid, not a guarantee

## Roadmap

- Optional `--database` introspection (table size, bloat hints)
- GitHub Action wrapper
- Expand dialect coverage for common ORMs / squawk-style rules

## License

MIT
