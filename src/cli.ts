#!/usr/bin/env bun
import { checkSql } from "./index";

const USAGE = `Usage:
  bun run check <file.sql>
  bun run check -            # read SQL from stdin
  echo "SELECT 1" | bun run check

Options:
  --compact                  Output compact JSON
  -h, --help                 Show this help`;

async function readStdin(): Promise<string> {
  return Bun.stdin.text();
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const help = args.includes("-h") || args.includes("--help");
  const compact = args.includes("--compact");
  const positional = args.filter((arg) => !arg.startsWith("-") || arg === "-");

  if (help) {
    console.log(USAGE);
    process.exit(0);
  }

  let sql: string;

  if (positional.length > 1) {
    console.error(USAGE);
    process.exit(2);
  }

  const input = positional[0];

  if (!input) {
    if (process.stdin.isTTY) {
      console.error(USAGE);
      process.exit(2);
    }
    sql = await readStdin();
  } else if (input === "-") {
    sql = await readStdin();
  } else {
    const file = Bun.file(input);
    if (!(await file.exists())) {
      console.error(`File not found: ${input}`);
      process.exit(2);
    }
    sql = await file.text();
  }

  const result = checkSql(sql.replace(/^\uFEFF/, ""));
  console.log(JSON.stringify(result, null, compact ? undefined : 2));
  process.exit(result.ok ? 0 : 1);
}

await main();
