/**
 * 🧙 一站式設定精靈 — `npm run setup`
 *
 * 專為完全唔識技術嘅用家而設：跟住畫面指示做，逐步教你喺邊度禁掣、
 * 複製乜嘢貼上嚟。所有可以自動做嘅嘢（換長效token、搵Page ID、
 * 搵IG帳號ID、測試連線、寫入.env）都會自動完成。
 *
 * 每一步直接撳 Enter = 跳過（保留現有設定）。
 */
import { randomBytes } from "node:crypto";
import { createInterface } from "node:readline/promises";
import { readEnvFile, writeEnvFile } from "./envFile.js";

const GRAPH = "https://graph.facebook.com/v21.0";
const ENV_PATH = ".env";

const rl = createInterface({ input: process.stdin, output: process.stdout });
// If input ends (Ctrl-D / piped), treat every remaining question as "skip"
let inputClosed = false;
const closedPromise = new Promise<string>((resolveClosed) => {
  rl.on("close", () => {
    inputClosed = true;
    resolveClosed("");
  });
});
const saved = readEnvFile(ENV_PATH);
const updates = new Map<string, string>();

function current(key: string): string {
  return updates.get(key) ?? saved.get(key) ?? "";
}

function mask(v: string): string {
  if (!v) return "（未設定）";
  return v.length <= 8 ? "****" : `${v.slice(0, 4)}…${v.slice(-4)}`;
}

async function ask(question: string): Promise<string> {
  if (inputClosed) return "";
  const answer = await Promise.race([rl.question(question), closedPromise]);
  return answer.trim();
}

function ok(msg: string) {
  console.log(`  ✅ ${msg}`);
}
function bad(msg: string) {
  console.log(`  ❌ ${msg}`);
}
function note(msg: string) {
  console.log(`  ℹ️  ${msg}`);
}

// ─────────────────────────────────────────────────────────────────────
async function stepDatabase() {
  console.log(`
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
第 1 步：資料庫（Postgres）
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
最簡單方法（免費）：
  1. 開 https://supabase.com → 註冊 → New project
  2. 建好之後：Project Settings →  Database → Connection string → URI
  3. 複製嗰條 postgres://... 連結（記得將 [YOUR-PASSWORD] 換做你設嘅密碼）
而家設定：${mask(current("DATABASE_URL"))}`);

  const v = await ask("貼上 DATABASE_URL（Enter=跳過）：");
  if (v) updates.set("DATABASE_URL", v);

  const url = current("DATABASE_URL");
  if (!url) {
    note("跳過 — 冇資料庫好多功能行唔到，記得遲啲返嚟設定。");
    return;
  }
  try {
    const pgMod = await import("pg");
    const pool = new pgMod.default.Pool({
      connectionString: url,
      max: 1,
      connectionTimeoutMillis: 10_000,
      ssl: url.includes("supabase.co") ? { rejectUnauthorized: false } : undefined,
    });
    await pool.query("SELECT 1");
    ok("資料庫連線成功！");
    const doMigrate = await ask("要唔要而家自動建立資料表？(y/N)：");
    if (doMigrate.toLowerCase() === "y") {
      const { readFileSync } = await import("node:fs");
      await pool.query(readFileSync("src/db/schema.sql", "utf8"));
      ok("資料表已建立。");
    }
    await pool.end();
  } catch (e) {
    bad(`連線失敗：${(e as Error).message}`);
    note("檢查密碼有冇換返、網絡有冇問題。可以遲啲再行一次 npm run setup。");
  }
}

// ─────────────────────────────────────────────────────────────────────
async function stepClaude() {
  console.log(`
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
第 2 步：Claude API（寫文案用）
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  1. 開 https://platform.claude.com → 註冊/登入
  2. 左邊選單 API Keys → Create Key → 複製（sk-ant- 開頭）
而家設定：${mask(current("ANTHROPIC_API_KEY"))}`);

  const v = await ask("貼上 ANTHROPIC_API_KEY（Enter=跳過）：");
  if (v) updates.set("ANTHROPIC_API_KEY", v);

  const key = current("ANTHROPIC_API_KEY");
  if (!key) return note("跳過。");
  try {
    const res = await fetch("https://api.anthropic.com/v1/models", {
      headers: { "x-api-key": key, "anthropic-version": "2023-06-01" },
    });
    if (res.ok) ok("Claude API key 有效！");
    else bad(`Key 無效（HTTP ${res.status}）— 檢查有冇複製漏咗字。`);
  } catch (e) {
    bad(`測試失敗：${(e as Error).message}`);
  }
}

// ─────────────────────────────────────────────────────────────────────
async function stepMeta() {
  console.log(`
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
第 3 步：Instagram / Meta（發佈 + 讀取對標帳號用）
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
事前準備（一次性，喺手機/網頁做）：
  A. IG App：設定 → 帳戶類型 → 轉為「商業帳戶」(Business)
  B. 將 IG 帳戶連結一個 Facebook 專頁（IG 設定 → 分享到其他應用程式 → Facebook）

然後開發者設定（全部喺瀏覽器禁掣）：
  1. 開 https://developers.facebook.com → My Apps → Create App → 類型揀「Business」
  2. 建好 App 之後：App settings → Basic
     → 影住「App ID」同「App secret」（撳 Show 顯示）
  3. 開 https://developers.facebook.com/tools/explorer/
     → 右上角揀你個 App
     → User or Page 揀「User Token」
     → Permissions 加：instagram_basic、instagram_content_publish、
       pages_show_list、pages_read_engagement、business_management
     → 撳「Generate Access Token」→ 登入授權 → 複製條 token

之後貼三樣嘢俾我，其餘我自動搞掂（換長效token、搵Page/IG ID、測試）。
而家設定：token ${mask(current("IG_ACCESS_TOKEN"))} / IG ID ${current("IG_BUSINESS_ACCOUNT_ID") || "（未設定）"}`);

  const appId = await ask("① App ID（Enter=跳過成個第3步）：");
  if (!appId) return note("跳過。");
  const appSecret = await ask("② App secret：");
  const shortToken = await ask("③ 啱啱複製嘅 Access Token：");
  if (!appSecret || !shortToken) return bad("三樣都要填，下次再嚟過。");

  // 1) 換長效 token（約60日）
  let longToken: string;
  try {
    const res = await fetch(
      `${GRAPH}/oauth/access_token?grant_type=fb_exchange_token` +
        `&client_id=${encodeURIComponent(appId)}` +
        `&client_secret=${encodeURIComponent(appSecret)}` +
        `&fb_exchange_token=${encodeURIComponent(shortToken)}`,
    );
    const data = (await res.json()) as { access_token?: string; error?: { message?: string } };
    if (!data.access_token) throw new Error(data.error?.message ?? `HTTP ${res.status}`);
    longToken = data.access_token;
    ok("已自動換成長效 token（約60日有效）。");
  } catch (e) {
    bad(`換長效 token 失敗：${(e as Error).message}`);
    return;
  }

  // 2) 自動搵 Facebook 專頁
  interface PageInfo { id: string; name: string; instagram_business_account?: { id: string } }
  let pages: PageInfo[];
  try {
    const res = await fetch(
      `${GRAPH}/me/accounts?fields=id,name,instagram_business_account&access_token=${encodeURIComponent(longToken)}`,
    );
    const data = (await res.json()) as { data?: PageInfo[]; error?: { message?: string } };
    if (!data.data) throw new Error(data.error?.message ?? `HTTP ${res.status}`);
    pages = data.data;
  } catch (e) {
    bad(`讀取專頁列表失敗：${(e as Error).message}`);
    return;
  }
  if (pages.length === 0) {
    bad("你嘅帳號下面搵唔到 Facebook 專頁 — 檢查上面事前準備 B 有冇做。");
    return;
  }

  let page = pages[0];
  if (pages.length > 1) {
    console.log("  搵到多個專頁：");
    pages.forEach((p, i) =>
      console.log(`    ${i + 1}. ${p.name}${p.instagram_business_account ? "（已連結IG ✓）" : ""}`),
    );
    const pick = Number(await ask(`揀邊個？(1-${pages.length})：`)) || 1;
    page = pages[Math.min(Math.max(pick, 1), pages.length) - 1];
  }
  ok(`已選專頁：${page.name}（ID: ${page.id}）`);

  // 3) 自動搵 IG 商業帳號 ID
  const igId = page.instagram_business_account?.id;
  if (!igId) {
    bad("呢個專頁未連結 IG 商業帳戶 — 做返事前準備 A+B 再嚟。");
    return;
  }
  ok(`已自動搵到 IG 商業帳號 ID：${igId}`);

  updates.set("IG_ACCESS_TOKEN", longToken);
  updates.set("FB_PAGE_ID", page.id);
  updates.set("IG_BUSINESS_ACCOUNT_ID", igId);

  // 4) 測試 Business Discovery（讀對標帳號）
  try {
    const fields = `business_discovery.username(am730hk){media.limit(1){permalink}}`;
    const res = await fetch(
      `${GRAPH}/${igId}?fields=${encodeURIComponent(fields)}&access_token=${encodeURIComponent(longToken)}`,
    );
    const data = (await res.json()) as { business_discovery?: unknown; error?: { message?: string } };
    if (data.business_discovery) ok("Business Discovery 測試成功 — 可以讀取對標帳號！");
    else bad(`Business Discovery 測試失敗：${data.error?.message ?? "未知錯誤"}（檢查 instagram_basic 權限）`);
  } catch (e) {
    bad(`Business Discovery 測試失敗：${(e as Error).message}`);
  }

  note("提示：長效 token 約60日過期，到時再行一次 npm run setup 更新。");
}

// ─────────────────────────────────────────────────────────────────────
async function stepDashboard() {
  console.log(`
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
第 4 步：審核後台密碼
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
而家設定：${current("DASHBOARD_ADMIN_PASSWORD") && current("DASHBOARD_ADMIN_PASSWORD") !== "change-me" ? "已設定" : "（未設定）"}`);

  const v = await ask("設定一個登入密碼（Enter=跳過）：");
  if (v) updates.set("DASHBOARD_ADMIN_PASSWORD", v);

  const secret = current("DASHBOARD_SESSION_SECRET");
  if (!secret || secret === "change-me-too") {
    updates.set("DASHBOARD_SESSION_SECRET", randomBytes(32).toString("hex"));
    ok("已自動生成 session 密鑰。");
  }
}

// ─────────────────────────────────────────────────────────────────────
async function main() {
  console.log(`
╔═══════════════════════════════════════════════╗
║   NEWS-IG-SOCIAL 設定精靈 🧙                   ║
║   跟住指示做就得，每步 Enter 可跳過             ║
╚═══════════════════════════════════════════════╝`);

  await stepDatabase();
  await stepClaude();
  await stepMeta();
  await stepDashboard();

  if (updates.size > 0) {
    writeEnvFile(ENV_PATH, updates);
    console.log(`\n✅ 已寫入 ${updates.size} 項設定到 .env`);
  } else {
    console.log("\nℹ️ 冇任何改動。");
  }

  console.log(`
下一步：
  npm run dashboard:dev   → 開審核後台 http://localhost:3000
  （登入後按「🔍 尋找最新資料」→「✨ 生成草稿」）
`);
  if (!inputClosed) rl.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
