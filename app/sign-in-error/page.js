import { accountSignInAvailable } from '../../lib/auth.js';
import { startGoogleSignIn } from '../account-actions.js';

export const dynamic = 'force-dynamic';

export default function SignInError() {
  return (
    <main className="workspace storage-error">
      <h1>Could not sign in</h1>
      <p>Try Google sign-in again, or return to the workspace as a guest.</p>
      <div className="actions">
        {accountSignInAvailable() && <form action={startGoogleSignIn}>
          <button className="primary">Try again</button>
        </form>}
        <a className="button" href="/">Back to workspace</a>
      </div>
    </main>
  );
}
