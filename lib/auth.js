import { createHash } from 'node:crypto';
import NextAuth from 'next-auth';
import Google from 'next-auth/providers/google';
import { usesBrowserStorage } from './storage-mode.js';

export function accountSignInAvailable() {
  return usesBrowserStorage() && Boolean(
    process.env.AUTH_SECRET && process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET,
  );
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [Google({ authorization: { params: { prompt: 'select_account' } } })],
  session: { strategy: 'jwt' },
  pages: { error: '/sign-in-error' },
  callbacks: {
    jwt({ token, account }) {
      if (account?.provider === 'google' && account.providerAccountId) {
        token.accountKey = createHash('sha256').update(`google:${account.providerAccountId}`).digest('hex');
      }
      // The workspace only needs a stable profile key.
      delete token.name;
      delete token.email;
      delete token.picture;
      return token;
    },
    session({ session, token }) {
      return { expires: session.expires, accountKey: token.accountKey };
    },
  },
});
