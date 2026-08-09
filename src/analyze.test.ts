import { describe, expect, it } from "vitest";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { splitStatements } from "./parse.js";
import { analyzeStatements } from "./analyze.js";
import { runCheck } from "./run.js";

const fixtures = resolve(dirname(fileURLToPath(import.meta.url)), "..", "fixtures");

describe("splitStatements", () => {
  it("splits on semicolons outside quotes", () => {
    const stmts = splitStatements(
      "SELECT ';'; ALTER TABLE t DROP COLUMN c; -- trailing",
    );
    expect(stmts.length).toBe(2);
    expect(stmts[1]).toMatch(/DROP COLUMN/i);
  });
});

describe("analyzeStatements", () => {
  it("flags blocking index and drop column", () => {
    const findings = analyzeStatements([
      "CREATE INDEX foo ON bar (id)",
      "ALTER TABLE bar DROP COLUMN old",
    ]);
    const codes = findings.map((f) => f.code);
    expect(codes).toContain("CREATE_INDEX_BLOCKING");
    expect(codes).toContain("DROP_COLUMN");
  });

  it("allows concurrent index", () => {
    const findings = analyzeStatements([
      "CREATE INDEX CONCURRENTLY foo ON bar (id)",
    ]);
    expect(findings.some((f) => f.code === "CREATE_INDEX_BLOCKING")).toBe(
      false,
    );
  });
});

describe("runCheck", () => {
  it("marks risky fixture as failing", () => {
    const report = runCheck({ file: join(fixtures, "risky.sql") });
    expect(report.summary.fail).toBeGreaterThan(0);
    expect(report.summary.riskScore).toBeGreaterThan(0);
  });

  it("keeps safe fixture free of fails", () => {
    const report = runCheck({ file: join(fixtures, "safe.sql") });
    expect(report.summary.fail).toBe(0);
  });
});
