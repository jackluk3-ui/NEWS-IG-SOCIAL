import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { sessionCookieName, verifySessionToken } from "@/lib/auth";
import { query } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function EditDraftPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const cookieStore = await cookies();
  if (!verifySessionToken(cookieStore.get(sessionCookieName())?.value)) {
    redirect("/login");
  }

  const { id } = await params;
  const res = await query<{
    id: string;
    headline: string;
    body: string;
    cta: string;
    hashtags: string[];
  }>(`SELECT id, headline, body, cta, hashtags FROM drafts WHERE id = $1`, [id]);
  if (res.rows.length === 0) notFound();
  const draft = res.rows[0];

  return (
    <main>
      <h1>編輯草稿</h1>
      <p className="sub">儲存後草稿會保持「待審核」狀態，封面圖會用新標題重新生成（下次 pipeline 運行時）。</p>
      <form action={`/api/drafts/${draft.id}`} method="post">
        <input type="hidden" name="action" value="save" />
        <label htmlFor="headline">標題（【】格式）</label>
        <input id="headline" name="headline" type="text" defaultValue={draft.headline} required />
        <label htmlFor="body">內文（段落之間留一行空行）</label>
        <textarea id="body" name="body" defaultValue={draft.body} required />
        <label htmlFor="cta">Follow 呼籲</label>
        <input id="cta" name="cta" type="text" defaultValue={draft.cta} required />
        <label htmlFor="hashtags">Hashtags（以空格分隔）</label>
        <input
          id="hashtags"
          name="hashtags"
          type="text"
          defaultValue={(draft.hashtags ?? []).join(" ")}
        />
        <div className="actions">
          <button className="primary" type="submit">儲存</button>
          <a className="btn" href="/">取消</a>
        </div>
      </form>
    </main>
  );
}
