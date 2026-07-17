import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

/** True when the given module URL is the script Node was started with. */
export function isMain(moduleUrl: string): boolean {
  if (!process.argv[1]) return false;
  try {
    return resolve(fileURLToPath(moduleUrl)) === resolve(process.argv[1]);
  } catch {
    return false;
  }
}
