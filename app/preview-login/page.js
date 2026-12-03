/**
 * Preview login page.
 * Shows a simple password form that posts to /api/preview-auth.
 * Only shown when PREVIEW_SECRET is set (middleware redirects here).
 */
export default async function PreviewLoginPage({ searchParams }) {
  const params = await searchParams;
  const hasError = params.error === '1';
  const from = params.from || '/';

  return (
    <div
      dir="rtl"
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#0f1923',
        fontFamily: 'Arial, sans-serif',
        color: '#f5f0e8',
      }}
    >
      <div
        style={{
          background: '#1a2535',
          borderRadius: 20,
          padding: '40px 32px',
          width: '100%',
          maxWidth: 360,
          border: '1px solid rgba(201,168,76,.2)',
        }}
      >
        <div style={{ textAlign: 'center', marginBottom: 28 }}>
          <div style={{ fontSize: 36, marginBottom: 8 }}>🔐</div>
          <h1 style={{ fontSize: 20, fontWeight: 700, marginBottom: 4 }}>גרסת פיתוח</h1>
          <p style={{ fontSize: 13, color: 'rgba(245,240,232,.5)', margin: 0 }}>
            הזינו את קוד הגישה שקיבלתם
          </p>
        </div>

        {hasError && (
          <div
            style={{
              background: 'rgba(239,68,68,.15)',
              border: '1px solid rgba(239,68,68,.3)',
              borderRadius: 10,
              padding: '10px 14px',
              marginBottom: 16,
              fontSize: 13,
              color: '#fca5a5',
              textAlign: 'center',
            }}
          >
            קוד גישה שגוי, נסו שוב
          </div>
        )}

        <form action="/api/preview-auth" method="POST">
          <input type="hidden" name="from" value={from} />
          <div style={{ marginBottom: 16 }}>
            <input
              type="password"
              name="secret"
              placeholder="קוד גישה"
              autoFocus
              required
              style={{
                width: '100%',
                padding: '12px 16px',
                borderRadius: 12,
                border: '1px solid rgba(201,168,76,.25)',
                background: '#0f1923',
                color: '#f5f0e8',
                fontSize: 15,
                outline: 'none',
                boxSizing: 'border-box',
                textAlign: 'right',
                direction: 'rtl',
              }}
            />
          </div>
          <button
            type="submit"
            style={{
              width: '100%',
              padding: '12px',
              borderRadius: 12,
              border: 'none',
              background: '#c9a84c',
              color: '#0f1923',
              fontWeight: 700,
              fontSize: 15,
              cursor: 'pointer',
            }}
          >
            כניסה
          </button>
        </form>
      </div>
    </div>
  );
}
