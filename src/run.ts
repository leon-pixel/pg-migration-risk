import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { splitStatements } from "./parse.js";
import { analyzeStatements } from "./analyze.js";
import type { Finding, RiskReport, Severity } from "./types.js";

function riskScore(findings: Finding[]): number {
  let score = 0;
  for (const f of findings) {
    if (f.severity === "fail") score += 25;
    else if (f.severity === "warn") score += 10;
  }
  return Math.min(100, score);
}

function count(findings: Finding[], severity: Severity): number {
  return findings.filter((f) => f.severity === severity).length;
}

export type RunOptions = {
  file: string;
};

export function runCheck(options: RunOptions): RiskReport {
  const file = resolve(options.file);
  const sql = readFileSync(file, "utf8");
  const statements = splitStatements(sql);
  const findings = analyzeStatements(statements);

  if (statements.length === 0) {
    findings.push({
      severity: "warn",
      code: "EMPTY_SQL",
      message: "No SQL statements found in file",
    });
  } else if (findings.length === 0) {
    findings.push({
      severity: "ok",
      code: "NO_KNOWN_RISKS",
      message:
        "No high-risk patterns matched. Static heuristics only; review still recommended.",
    });
  }

  return {
    scannedAt: new Date().toISOString(),
    file,
    statementCount: statements.length,
    findings,
    summary: {
      ok: count(findings, "ok"),
      warn: count(findings, "warn"),
      fail: count(findings, "fail"),
      riskScore: riskScore(findings.filter((f) => f.code !== "NO_KNOWN_RISKS")),
    },
  };
}
