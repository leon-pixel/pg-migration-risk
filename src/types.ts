export type Severity = "ok" | "warn" | "fail";

export type Finding = {
  severity: Severity;
  code: string;
  message: string;
  suggestion?: string;
  statementIndex?: number;
  sqlSnippet?: string;
};

export type RiskReport = {
  scannedAt: string;
  file: string;
  statementCount: number;
  findings: Finding[];
  summary: {
    ok: number;
    warn: number;
    fail: number;
    riskScore: number;
  };
};
