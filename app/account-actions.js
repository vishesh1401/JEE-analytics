'use server';

import { accountSignInAvailable, signIn, signOut } from '../lib/auth.js';
import { cloudStorageConfigured } from '../lib/cloud-config.js';

export async function startGoogleSignIn() {
  if (accountSignInAvailable() && cloudStorageConfigured()) await signIn('google', { redirectTo: '/' });
}

export async function endSession() {
  if (accountSignInAvailable()) await signOut({ redirectTo: '/' });
}
