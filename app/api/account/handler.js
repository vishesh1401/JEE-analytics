import { accountSignInAvailable, auth } from '../../../lib/auth.js';
import { cloudStorageConfigured } from '../../../lib/cloud-config.js';
import { InputError } from '../../../lib/csv.js';
import { respondError } from '../../../lib/http.js';

export async function accountResponse(handle) {
  let response;
  try {
    if (!accountSignInAvailable() || !cloudStorageConfigured()) throw new InputError('Account sync is not configured yet.', 503);
    const session = await auth();
    if (!session?.accountKey) throw new InputError('Sign in to access your account.', 401);
    response = await handle(session.accountKey);
  } catch (error) {
    // Provider errors can contain connection details. Only app-owned input errors are safe to expose.
    response = error instanceof InputError
      ? respondError(error)
      : Response.json({ error: 'Account storage is temporarily unavailable. Try again.' }, { status: 503 });
  }
  response.headers.set('Cache-Control', 'private, no-store');
  return response;
}
