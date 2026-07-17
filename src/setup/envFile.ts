import { existsSync, readFileSync, writeFileSync, copyFileSync } from "node:fs";

/**
 * Minimal .env reader/writer used by the setup wizard.
 * Preserves existing lines/comments; updates values in place; appends new keys.
 */

export function readEnvFile(path: string): Map<string, string> {
  const map = new Map<string, string>();
  if (!existsSync(path)) return map;
  for (const line of readFileSync(path, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m) map.set(m[1], m[2]);
  }
  return map;
}

export function writeEnvFile(path: string, updates: Map<string, string>): void {
  let lines: string[] = [];
  if (existsSync(path)) {
    lines = readFileSync(path, "utf8").split(/\r?\n/);
  } else if (existsSync(".env.example")) {
    // start from the documented template so comments/structure are kept
    copyFileSync(".env.example", path);
    lines = readFileSync(path, "utf8").split(/\r?\n/);
  }

  const done = new Set<string>();
  lines = lines.map((line) => {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=/);
    if (m && updates.has(m[1])) {
      done.add(m[1]);
      return `${m[1]}=${updates.get(m[1])}`;
    }
    return line;
  });

  for (const [k, v] of updates) {
    if (!done.has(k)) lines.push(`${k}=${v}`);
  }

  writeFileSync(path, lines.join("\n"));
}
