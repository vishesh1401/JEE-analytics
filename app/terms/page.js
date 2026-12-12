export const metadata = { title: 'Terms of Service | JEE Analytics' };

export default function TermsPage() {
  return (
    <main className="policy-page">
      <header>
        <h1>Terms of service</h1>
        <p>JEE Analytics is a personal workspace for reviewing JEE Main practice tests.</p>
      </header>

      <section>
        <h2>Practice results</h2>
        <p>Scores, charts and study suggestions use the records you enter or import. Use the
          workspace to guide revision and refer to the exam authority for official results and
          exam rules.</p>
      </section>

      <section>
        <h2>Your workspace</h2>
        <p>Log or import practice records you have permission to use. You can use JEE Analytics
          as a guest or sign in with Google to sync records. History includes a CSV export for
          keeping your own copy.</p>
      </section>

      <a className="button" href="/">Back to workspace</a>
    </main>
  );
}
