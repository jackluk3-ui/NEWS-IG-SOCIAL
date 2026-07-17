import { cookies } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { sessionCookieName, verifySessionToken } from "@/lib/auth";
import { query } from "@/lib/db";

export const dynamic = "force-dynamic";

const STATUSES = ["pending", "approved", "published", "rejected", "failed"] as const;
type Status = (typeof STATUSES)[number];

const STATUS_LABELS: Record<Status, string> = {
  pending: "待審核",
  approved: "已批准（隊列中）",
  published: "已發佈",
  rejected: "已拒絕",
  failed: "發佈失敗",
};

interface DraftRow {
  id: string;
  headline: string;
  body: string;
  cta: string;
  hashtags: string[];
  image_file: string | null;
  status: Status;
  scheduled_at: string | null;
  created_at: string;
  source_name: string;
  source_url: string;
  category: string;
}

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{
    status?: string;
    found?: string;
    generated?: string;
    error?: string;
  }>;
}) {
  const cookieStore = await cookies();
  if (!verifySessionToken(cookieStore.get(sessionCookieName())?.value)) {
    redirect("/login");
  }

  const { status: rawStatus, found, generated, error } = await searchParams;
  const status: Status = STATUSES.includes(rawStatus as Status)
    ? (rawStatus as Status)
    : "pending";

  const res = await query<DraftRow>(
    `SELECT d.id, d.headline, d.body, d.cta, d.hashtags, d.image_file,
            d.status, d.scheduled_at, d.created_at,
            f.source_name, f.source_url, f.category
       FROM drafts d
       JOIN fact_records f ON f.id = d.fact_id
      WHERE d.status = $1
      ORDER BY d.created_at DESC
      LIMIT 100`,
    [status],
  );

  const pendingFacts = await query<{ n: string }>(
    `SELECT count(*)::text AS n FROM fact_records WHERE status='new'`,
  );
  const newFactCount = Number(pendingFacts.rows[0]?.n ?? 0);

  return (
    <main>
      <h1>審核後台</h1>
      <p className="sub">「尋找」抓取來源最新資料 →「生成」產生圖＋文草稿 → 批准後自動排程發佈。</p>

      <div className="toolbar">
        <form action="/api/actions/ingest" method="post">
          <button className="primary" type="submit">🔍 尋找最新資料</button>
        </form>
        <form action="/api/actions/generate" method="post">
          <button className="approve" type="submit" disabled={newFactCount === 0}>
            ✨ 生成草稿{newFactCount > 0 ? `（${newFactCount} 條新資料）` : ""}
          </button>
        </form>
      </div>

      {found !== undefined ? (
        <p className="flash ok">尋找完成：新增 {found} 條資料。{Number(found) > 0 ? "可以按「生成草稿」。" : ""}</p>
      ) : null}
      {generated !== undefined ? (
        <p className="flash ok">生成完成：新增 {generated} 個草稿（每次最多 3 個）。</p>
      ) : null}
      {error ? <p className="flash err">執行失敗：{error}</p> : null}

      <nav className="tabs">
        {STATUSES.map((s) => (
          <Link key={s} href={`/?status=${s}`} className={s === status ? "active" : ""}>
            {STATUS_LABELS[s]}
          </Link>
        ))}
      </nav>

      {res.rows.length === 0 ? (
        <p className="sub">冇「{STATUS_LABELS[status]}」嘅草稿。</p>
      ) : (
        res.rows.map((d) => <DraftCard key={d.id} draft={d} />)
      )}
    </main>
  );
}

function DraftCard({ draft }: { draft: DraftRow }) {
  const slot = draft.scheduled_at
    ? new Date(draft.scheduled_at).toLocaleString("zh-HK", {
        timeZone: process.env.TZ || "Asia/Hong_Kong",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      })
    : null;

  return (
    <div className="card">
      <div>
        {draft.image_file ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="cover" src={`/api/image/${draft.image_file}`} alt={draft.headline} />
        ) : (
          <div className="cover-missing">未有封面圖</div>
        )}
      </div>
      <div>
        <div className="headline">
          {draft.headline}
          <span className={`badge ${draft.status}`}>{draft.status}</span>
        </div>
        <p className="meta">
          資料來源：
          <a href={draft.source_url} target="_blank" rel="noreferrer">
            {draft.source_name}
          </a>
        </p>
        {slot ? <p className="meta">排程時段：{slot}</p> : null}
        {draft.status === "approved" && !slot ? (
          <p className="meta">排程時段：等候分配（publish worker 每分鐘分配一次）</p>
        ) : null}
        <p className="body-text">{draft.body}</p>
        <p className="body-text">{draft.cta}</p>
        <p className="hashtags">{(draft.hashtags ?? []).join(" ")}</p>

        <div className="actions">
          {draft.status === "pending" ? (
            <>
              <form action={`/api/drafts/${draft.id}`} method="post">
                <input type="hidden" name="action" value="approve" />
                <button className="approve" type="submit">✓ 批准</button>
              </form>
              <form action={`/api/drafts/${draft.id}`} method="post">
                <input type="hidden" name="action" value="reject" />
                <button className="reject" type="submit">✗ 拒絕</button>
              </form>
              <Link className="btn" href={`/drafts/${draft.id}/edit`}>✎ 編輯</Link>
            </>
          ) : null}
          {draft.status === "approved" ? (
            <form action={`/api/drafts/${draft.id}`} method="post">
              <input type="hidden" name="action" value="unapprove" />
              <button type="submit">↩ 撤回批准</button>
            </form>
          ) : null}
          {draft.status === "rejected" || draft.status === "failed" ? (
            <form action={`/api/drafts/${draft.id}`} method="post">
              <input type="hidden" name="action" value="repend" />
              <button type="submit">↩ 移回待審核</button>
            </form>
          ) : null}
        </div>
      </div>
    </div>
  );
}
