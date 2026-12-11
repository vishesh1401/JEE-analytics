import { exportMockCsv, parseMockCsv } from '../../../../lib/csv.js';
import { listMocks, importMocks } from '../../../../lib/database.js';
import { MAX_CSV_BYTES, readText, respondError } from '../../../../lib/http.js';

export const runtime = 'nodejs';

export function GET() {
  try {
    return new Response(exportMockCsv(listMocks()), {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="jee_mocks_export.csv"',
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    return respondError(error);
  }
}

export async function POST(request) {
  try {
    return Response.json(importMocks(parseMockCsv(await readText(request, MAX_CSV_BYTES))));
  } catch (error) {
    return respondError(error);
  }
}
