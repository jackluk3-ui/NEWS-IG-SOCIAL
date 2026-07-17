import { createHmac, timingSafeEqual } from "crypto";

/**
 * Minimal single-admin auth (Module 4):
 *  - login form posts the password → compared with DASHBOARD_ADMIN_PASSWORD
 *  - on success we set a signed session cookie (HMAC of a fixed payload)
 * You said you'll harden this yourself — this is deliberately simple.
 */

const COOKIE_NAME = "nis_session";

function secret(): string {
  const s = process.env.DASHBOARD_SESSION_SECRET;
  if (!s) throw new Error("DASHBOARD_SESSION_SECRET is not set");
  return s;
}

export function sessionCookieName(): string {
  return COOKIE_NAME;
}

export function makeSessionToken(): string {
  const payload = "admin";
  const sig = createHmac("sha256", secret()).update(payload).digest("hex");
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string | undefined): boolean {
  if (!token) return false;
  const dot = token.lastIndexOf(".");
  if (dot < 0) return false;
  const payload = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const expected = createHmac("sha256", secret()).update(payload).digest("hex");
  try {
    return (
      payload === "admin" &&
      timingSafeEqual(Buffer.from(sig, "hex"), Buffer.from(expected, "hex"))
    );
  } catch {
    return false;
  }
}

export function checkPassword(password: string): boolean {
  const expected = process.env.DASHBOARD_ADMIN_PASSWORD;
  if (!expected) throw new Error("DASHBOARD_ADMIN_PASSWORD is not set");
  const a = Buffer.from(password);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}
