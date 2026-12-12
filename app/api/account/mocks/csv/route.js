import { importAccountMocks, listAccountMocks } from '../../../../../lib/cloud-storage.js';
import { exportMockCsv, parseMockCsv } from '../../../../../lib/csv.js';
import { ACCOUNT_MAX_CSV_BYTES } from '../../../../../lib/csv-limits.js';
import { readText } from '../../../../../lib/http.js';
import { accountResponse } from '../../handler.js';

export const runtime = 'nodejs';

export function GET() {
  return accountResponse(async (owner) => new Response(exportMockCsv(await listAccountMocks(owner)), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="jee_mocks_export.csv"',
    },
  }));
}

export function POST(request) {
  return accountResponse(async (owner) => Response.json(
    await importAccountMocks(owner, parseMockCsv(await readText(request, ACCOUNT_MAX_CSV_BYTES))),
  ));
}
