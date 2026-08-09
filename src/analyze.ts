import { normalizeSql } from "./parse.js";
import type { Finding, Severity } from "./types.js";

type Rule = {
  code: string;
  severity: Severity;
  test: (sql: string) => boolean;
  message: string;
  suggestion: string;
};

const RULES: Rule[] = [
  {
    code: "DROP_TABLE",
    severity: "fail",
    test: (s) => /\bDROP\s+TABLE\b/i.test(s),
    message: "DROP TABLE destroys data and takes an ACCESS EXCLUSIVE lock",
    suggestion:
      "Prefer rename + dual-write / backfill, then drop in a later release after traffic moves",
  },
  {
    code: "DROP_COLUMN",
    severity: "fail",
    test: (s) => /\bDROP\s+COLUMN\b/i.test(s),
    message: "DROP COLUMN rewrites rows and locks the table",
    suggestion:
      "Stop writing the column first, deploy code that ignores it, then drop in a follow-up migration",
  },
  {
    code: "ALTER_TYPE",
    severity: "fail",
    test: (s) =>
      /\bALTER\s+COLUMN\b.+\bTYPE\b/i.test(s) ||
      /\bALTER\s+COLUMN\b.+\bSET\s+DATA\s+TYPE\b/i.test(s),
    message: "Changing column type often rewrites the table under a heavy lock",
    suggestion:
      "Add a new column, backfill in batches, switch reads/writes, then drop the old column",
  },
  {
    code: "ADD_FK",
    severity: "fail",
    test: (s) =>
      /\bADD\s+CONSTRAINT\b.+\bFOREIGN\s+KEY\b/i.test(s) ||
      /\bADD\s+FOREIGN\s+KEY\b/i.test(s),
    message: "Adding a FOREIGN KEY validates existing rows and can lock both tables",
    suggestion:
      "Use NOT VALID then VALIDATE CONSTRAINT in a separate low-traffic window when possible",
  },
  {
    code: "CREATE_INDEX_BLOCKING",
    severity: "fail",
    test: (s) =>
      /\bCREATE\s+(UNIQUE\s+)?INDEX\b/i.test(s) &&
      !/\bCONCURRENTLY\b/i.test(s),
    message: "CREATE INDEX without CONCURRENTLY blocks writes for the duration",
    suggestion: "Use CREATE INDEX CONCURRENTLY (cannot run inside a transaction block)",
  },
  {
    code: "REINDEX",
    severity: "fail",
    test: (s) => /\bREINDEX\b/i.test(s) && !/\bCONCURRENTLY\b/i.test(s),
    message: "REINDEX without CONCURRENTLY takes a strong lock",
    suggestion: "Prefer REINDEX CONCURRENTLY or rebuild via a new index swap",
  },
  {
    code: "TRUNCATE",
    severity: "fail",
    test: (s) => /\bTRUNCATE\b/i.test(s),
    message: "TRUNCATE takes ACCESS EXCLUSIVE and wipes data immediately",
    suggestion: "Delete in batches or truncate only empty/staging tables with a maintenance window",
  },
  {
    code: "ADD_NOT_NULL",
    severity: "warn",
    test: (s) =>
      /\bSET\s+NOT\s+NULL\b/i.test(s) ||
      (/\bADD\s+COLUMN\b/i.test(s) &&
        /\bNOT\s+NULL\b/i.test(s) &&
        !/\bDEFAULT\b/i.test(s)),
    message: "NOT NULL without a safe default can scan/lock the table",
    suggestion:
      "Add column nullable (or with default), backfill, then SET NOT NULL in a later step",
  },
  {
    code: "ADD_COLUMN_DEFAULT_VOLATILE",
    severity: "warn",
    test: (s) =>
      /\bADD\s+COLUMN\b/i.test(s) &&
      /\bDEFAULT\b/i.test(s) &&
      !/\bDEFAULT\s+NULL\b/i.test(s),
    message:
      "ADD COLUMN with DEFAULT may rewrite rows depending on Postgres version and default volatility",
    suggestion:
      "On modern Postgres, constant defaults are cheap; avoid volatile defaults (now(), random()) on large tables",
  },
  {
    code: "VACUUM_FULL",
    severity: "fail",
    test: (s) => /\bVACUUM\s+FULL\b/i.test(s),
    message: "VACUUM FULL rewrites the table under ACCESS EXCLUSIVE",
    suggestion: "Use regular VACUUM / autovacuum, or pg_repack during a window",
  },
  {
    code: "DISABLE_TRIGGER",
    severity: "warn",
    test: (s) => /\bDISABLE\s+TRIGGER\b/i.test(s),
    message: "Disabling triggers can leave constraints unenforced during the migration",
    suggestion: "Keep the window short and re-enable triggers in the same change set",
  },
  {
    code: "LOCK_EXCLUSIVE",
    severity: "warn",
    test: (s) => /\bLOCK\s+.+\b(ACCESS\s+EXCLUSIVE|EXCLUSIVE)\b/i.test(s),
    message: "Explicit exclusive lock will block other sessions",
    suggestion: "Confirm lock timeout and run during a maintenance window",
  },
];

function snippet(sql: string, max = 120): string {
  const oneLine = normalizeSql(sql);
  return oneLine.length > max ? `${oneLine.slice(0, max)}…` : oneLine;
}

export function analyzeStatement(
  sql: string,
  statementIndex: number,
): Finding[] {
  const findings: Finding[] = [];
  const normalized = normalizeSql(sql);
  for (const rule of RULES) {
    if (rule.test(normalized)) {
      findings.push({
        severity: rule.severity,
        code: rule.code,
        message: rule.message,
        suggestion: rule.suggestion,
        statementIndex,
        sqlSnippet: snippet(sql),
      });
    }
  }
  return findings;
}

export function analyzeStatements(statements: string[]): Finding[] {
  const findings: Finding[] = [];
  statements.forEach((stmt, idx) => {
    findings.push(...analyzeStatement(stmt, idx + 1));
  });
  return findings;
}

export { RULES };
