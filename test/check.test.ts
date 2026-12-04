import { describe, expect, test } from "bun:test";
import { checkSql, checkSqlJson } from "../src/index";

describe("checkSql", () => {
  test("accepts a valid SELECT and returns an AST", () => {
    const result = checkSql("SELECT TOP 10 id, name FROM dbo.users WHERE id = 1");

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.ast.type).toBe("Program");
      expect(result.ast.body.length).toBe(1);
      expect(() => JSON.stringify(result.ast)).not.toThrow();
    }
  });

  test("accepts a batch with multiple statements", () => {
    const result = checkSql(`
      DECLARE @id INT = 1;
      SELECT id, name FROM dbo.users WHERE id = @id;
      UPDATE dbo.users SET name = 'x' WHERE id = @id;
    `);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.ast.body.length).toBe(3);
    }
  });

  test("accepts common T-SQL statements", () => {
    const statements = [
      "CREATE PROCEDURE dbo.p AS BEGIN SELECT 1 END",
      "MERGE INTO t USING s ON t.id = s.id WHEN MATCHED THEN UPDATE SET t.x = s.x;",
      "SELECT * FROM (VALUES (1), (2)) AS v(x);",
      "WITH cte AS (SELECT 1 AS n) SELECT n FROM cte;",
    ];

    for (const sql of statements) {
      expect(checkSql(sql).ok).toBe(true);
    }
  });

  test("rejects a missing FROM table", () => {
    const result = checkSql("SELECT a FROM");

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.ast).toBeNull();
      expect(result.errors[0]?.code).toBe("PARSE_FROM_EMPTY");
    }
  });

  test("rejects an empty SELECT column list", () => {
    const result = checkSql("SELECT FROM t");

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors[0]?.code).toBe("PARSE_SELECT_EMPTY_COLUMNS");
    }
  });

  test("rejects an unknown statement keyword", () => {
    const result = checkSql("SELEC 1");

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors[0]?.code).toBe("PARSE_STATEMENT_ERROR");
    }
  });

  test("rejects an unterminated string", () => {
    const result = checkSql("SELECT 'abc FROM t");

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors[0]?.code).toBe("LEX_UNTERMINATED_STRING");
    }
  });

  test("rejects empty input", () => {
    const result = checkSql("   \n\t ");

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors[0]?.code).toBe("EMPTY_SQL");
    }
  });

  test("reports line and column for errors", () => {
    const result = checkSql("SELECT 1;\nSELECT a FROM");

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors[0]?.line).toBe(2);
      expect(result.errors[0]?.column).toBe(10);
    }
  });

  test("serializes the result as JSON", () => {
    const json = checkSqlJson("SELECT 1 AS n");
    const parsed = JSON.parse(json);

    expect(parsed.ok).toBe(true);
    expect(parsed.ast.type).toBe("Program");
  });
});
