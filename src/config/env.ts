import "dotenv/config";

/** Read a required env var; throw with a clear message if missing. */
export function requireEnv(name: string): string {
  const v = process.env[name];
  if (!v || v.trim() === "") {
    throw new Error(
      `Missing required environment variable ${name}. Copy .env.example to .env and fill it in.`,
    );
  }
  return v.trim();
}

/** Read an optional env var (empty string → undefined). */
export function optionalEnv(name: string): string | undefined {
  const v = process.env[name];
  return v && v.trim() !== "" ? v.trim() : undefined;
}

export const env = {
  get databaseUrl() {
    return requireEnv("DATABASE_URL");
  },
  get anthropicApiKey() {
    return requireEnv("ANTHROPIC_API_KEY");
  },
  get igAccessToken() {
    return requireEnv("IG_ACCESS_TOKEN");
  },
  get igBusinessAccountId() {
    return requireEnv("IG_BUSINESS_ACCOUNT_ID");
  },
  newsApiKey: optionalEnv("NEWSAPI_KEY"),
  imageOutputDir: optionalEnv("IMAGE_OUTPUT_DIR") ?? "./output/images",
  puppeteerExecutablePath: optionalEnv("PUPPETEER_EXECUTABLE_PATH"),
  supabaseUrl: optionalEnv("SUPABASE_URL"),
  supabaseServiceRoleKey: optionalEnv("SUPABASE_SERVICE_ROLE_KEY"),
  supabaseStorageBucket: optionalEnv("SUPABASE_STORAGE_BUCKET") ?? "covers",
  imagePublicBaseUrl: optionalEnv("IMAGE_PUBLIC_BASE_URL"),
  timezone: optionalEnv("TZ") ?? "Asia/Hong_Kong",
};
