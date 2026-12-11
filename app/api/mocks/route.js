import { listMocks, saveMock } from '../../../lib/database.js';
import { readMock, respondError } from '../../../lib/http.js';

export const runtime = 'nodejs';

export function GET() {
  try {
    return Response.json(listMocks(), { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return respondError(error);
  }
}

export async function POST(request) {
  try {
    return Response.json(saveMock(await readMock(request)), { status: 201 });
  } catch (error) {
    return respondError(error);
  }
}
