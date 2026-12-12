export const metadata = { title: 'Privacy Policy | JEE Analytics' };

export default function PrivacyPage() {
  return (
    <main className="policy-page">
      <header>
        <h1>Privacy policy</h1>
        <p>How JEE Analytics handles sign-in and your JEE Main practice records.</p>
      </header>

      <section>
        <h2>Google sign-in</h2>
        <p>When you sign in, Google provides basic account information. JEE Analytics uses a hash
          of your Google account identifier to find your workspace and a session cookie to keep
          you signed in. Your Google name, email address and profile photo are excluded from the
          workspace session and the database that holds your practice records.</p>
      </section>

      <section>
        <h2>Mocks and score targets</h2>
        <p>Guest records and preferences stay in your browser. When you sign in, the Vercel-hosted
          app saves the mocks and default subject targets you enter or import in Neon Postgres so
          you can open them on other devices. Guest mocks are copied to your account only if you
          choose to copy them.</p>
      </section>

      <section>
        <h2>Managing your records</h2>
        <p>Use History to export your mocks as CSV or delete individual mocks. Signing out ends
          your session. Saved account records remain available the next time you sign in.</p>
      </section>

      <a className="button" href="/">Back to workspace</a>
    </main>
  );
}
