'use server';

import { accountSignInAvailable, signIn, signOut } from '../lib/auth.js';

export async function startGoogleSignIn() {
  if (accountSignInAvailable()) await signIn('google', { redirectTo: '/' });
}

export async function endSession() {
  if (accountSignInAvailable()) await signOut({ redirectTo: '/' });
}
