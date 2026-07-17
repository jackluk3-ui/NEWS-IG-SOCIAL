import { config } from "dotenv";
import { resolve } from "node:path";

// Share the repo-root .env with the dashboard (DATABASE_URL,
// DASHBOARD_ADMIN_PASSWORD, DASHBOARD_SESSION_SECRET, IMAGE_OUTPUT_DIR).
// Anything in dashboard/.env.local still takes precedence.
config({ path: resolve(process.cwd(), "../.env") });

/** @type {import('next').NextConfig} */
const nextConfig = {
  // pg is a Node-only dependency used in route handlers / server components
  serverExternalPackages: ["pg"],
};

export default nextConfig;
