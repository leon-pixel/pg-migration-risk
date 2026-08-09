/**
 * Split SQL into statements on semicolons, ignoring those inside quotes/comments.
 * Good enough for migration review; not a full SQL parser.
 */
export function splitStatements(sql: string): string[] {
  const out: string[] = [];
  let buf = "";
  let i = 0;
  let inSingle = false;
  let inDouble = false;
  let inLineComment = false;
  let inBlockComment = false;

  while (i < sql.length) {
    const ch = sql[i]!;
    const next = sql[i + 1];

    if (inLineComment) {
      buf += ch;
      if (ch === "\n") inLineComment = false;
      i += 1;
      continue;
    }

    if (inBlockComment) {
      buf += ch;
      if (ch === "*" && next === "/") {
        buf += next;
        i += 2;
        inBlockComment = false;
        continue;
      }
      i += 1;
      continue;
    }

    if (!inSingle && !inDouble) {
      if (ch === "-" && next === "-") {
        buf += ch + next;
        i += 2;
        inLineComment = true;
        continue;
      }
      if (ch === "/" && next === "*") {
        buf += ch + next;
        i += 2;
        inBlockComment = true;
        continue;
      }
    }

    if (ch === "'" && !inDouble) {
      buf += ch;
      if (inSingle && next === "'") {
        buf += next;
        i += 2;
        continue;
      }
      inSingle = !inSingle;
      i += 1;
      continue;
    }

    if (ch === '"' && !inSingle) {
      buf += ch;
      inDouble = !inDouble;
      i += 1;
      continue;
    }

    if (ch === ";" && !inSingle && !inDouble) {
      const trimmed = buf.trim();
      if (trimmed) out.push(trimmed);
      buf = "";
      i += 1;
      continue;
    }

    buf += ch;
    i += 1;
  }

  const trimmed = buf.trim();
  if (trimmed) out.push(trimmed);
  return out
    .map((s) => s.trim())
    .filter((s) => {
      const withoutLineComments = s
        .split("\n")
        .map((line) => line.replace(/--.*$/, "").trim())
        .filter(Boolean)
        .join("\n");
      const withoutBlock = withoutLineComments
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .trim();
      return withoutBlock.length > 0;
    });
}

export function normalizeSql(sql: string): string {
  return sql.replace(/\s+/g, " ").trim();
}
