export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  return (
    <div className="login-box">
      <h1>登入審核後台</h1>
      {error ? <p className="error">密碼錯誤，請再試。</p> : null}
      <form action="/api/login" method="post">
        <label htmlFor="password">管理員密碼</label>
        <input id="password" name="password" type="password" autoFocus required />
        <button type="submit" className="primary">
          登入
        </button>
      </form>
    </div>
  );
}
