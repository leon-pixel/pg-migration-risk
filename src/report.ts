import type { RiskReport } from "./types.js";

const label = { ok: "OK", warn: "WARN", fail: "FAIL" } as const;

export function formatHuman(report: RiskReport): string {
  const lines: string[] = [];
  lines.push(`pg-migration-risk - ${report.file}`);
  lines.push(
    `statements: ${report.statementCount}  ok: ${report.summary.ok}  warn: ${report.summary.warn}  fail: ${report.summary.fail}  riskScore: ${report.summary.riskScore}/100`,
  );
  lines.push("");

  for (const f of report.findings) {
    const where =
      f.statementIndex !== undefined ? `  (statement #${f.statementIndex})` : "";
    lines.push(`[${label[f.severity]}] ${f.code}${where}`);
    lines.push(`  ${f.message}`);
    if (f.sqlSnippet) lines.push(`  sql: ${f.sqlSnippet}`);
    if (f.suggestion) lines.push(`  tip: ${f.suggestion}`);
    lines.push("");
  }

  return lines.join("\n").trimEnd() + "\n";
}

export function formatJson(report: RiskReport): string {
  return JSON.stringify(report, null, 2) + "\n";
}

export function exitCode(report: RiskReport): number {
  if (report.summary.fail > 0) return 2;
  if (report.summary.warn > 0) return 1;
  return 0;
}
