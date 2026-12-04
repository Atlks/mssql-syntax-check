import { analyze, type AnalysisResult } from "@saralsql/tsql-parser";

export interface SqlSyntaxError {
  code: string;
  message: string;
  start: number;
  end: number;
  line: number;
  column: number;
}

export type SqlCheckResult =
  | {
      ok: true;
      ast: AnalysisResult["ast"];
      errors: [];
    }
  | {
      ok: false;
      ast: null;
      errors: SqlSyntaxError[];
    };

function offsetToLineColumn(sql: string, offset: number): { line: number; column: number } {
  let line = 1;
  let lineStart = 0;

  for (let i = 0; i < offset && i < sql.length; i++) {
    if (sql[i] === "\n") {
      line++;
      lineStart = i + 1;
    }
  }

  return { line, column: offset - lineStart + 1 };
}

function makeError(
  sql: string,
  code: string,
  message: string,
  start: number,
  end: number,
): SqlSyntaxError {
  const { line, column } = offsetToLineColumn(sql, start);
  return { code, message, start, end, line, column };
}

export function checkSql(sql: string): SqlCheckResult {
  if (!sql.trim()) {
    return {
      ok: false,
      ast: null,
      errors: [makeError(sql, "EMPTY_SQL", "SQL is empty", 0, 0)],
    };
  }

  let result: AnalysisResult;

  try {
    result = analyze(sql);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      ok: false,
      ast: null,
      errors: [makeError(sql, "PARSE_CRASH", message, 0, 0)],
    };
  }

  const errors = result.diagnostics
    .filter((diagnostic) => diagnostic.source === "parser" && diagnostic.severity === "error")
    .map((diagnostic) =>
      makeError(
        sql,
        diagnostic.code,
        diagnostic.message,
        diagnostic.start,
        diagnostic.end,
      ),
    );

  if (errors.length > 0) {
    return { ok: false, ast: null, errors };
  }

  return { ok: true, ast: result.ast, errors: [] };
}

export function checkSqlJson(sql: string, pretty = true): string {
  return JSON.stringify(checkSql(sql), null, pretty ? 2 : undefined);
}
