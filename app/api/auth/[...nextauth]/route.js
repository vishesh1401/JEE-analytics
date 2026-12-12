import { accountSignInAvailable, handlers } from '../../../../lib/auth.js';

export const runtime = 'nodejs';

export function GET(request) {
  if (!accountSignInAvailable()) return new Response(null, { status: 404 });
  return handlers.GET(request);
}

export function POST(request) {
  if (!accountSignInAvailable()) return new Response(null, { status: 404 });
  return handlers.POST(request);
}
