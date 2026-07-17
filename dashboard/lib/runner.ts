import { exec } from "node:child_process";
import { resolve } from "node:path";
import { promisify } from "node:util";

const execAsync = promisify(exec);

/** Repo root (dashboard runs from ./dashboard). */
const REPO_ROOT = resolve(process.cwd(), "..");

/**
 * Run a backend npm script from the repo root and capture its output.
 * Keeps all pipeline logic in /src — the dashboard only triggers it.
 */
export async function runBackend(
  script: "ingest" | "pipeline",
  extraArgs: string[] = [],
  timeoutMs = 5 * 60_000,
): Promise<{ ok: boolean; output: string }> {
  const args = extraArgs.length > 0 ? ` -- ${extraArgs.join(" ")}` : "";
  try {
    const { stdout, stderr } = await execAsync(`npm run -s ${script}${args}`, {
      cwd: REPO_ROOT,
      timeout: timeoutMs,
      maxBuffer: 10 * 1024 * 1024,
      env: process.env,
    });
    return { ok: true, output: `${stdout}\n${stderr}`.trim() };
  } catch (err) {
    const e = err as { stdout?: string; stderr?: string; message?: string };
    return {
      ok: false,
      output: `${e.stdout ?? ""}\n${e.stderr ?? ""}\n${e.message ?? ""}`.trim(),
    };
  }
}
