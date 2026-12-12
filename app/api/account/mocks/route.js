import { readAccountWorkspace, saveAccountMock } from '../../../../lib/cloud-storage.js';
import { readMock } from '../../../../lib/http.js';
import { accountResponse } from '../handler.js';

export const runtime = 'nodejs';

export function GET() {
  return accountResponse(async (owner) => Response.json(await readAccountWorkspace(owner)));
}

export function POST(request) {
  return accountResponse(async (owner) => Response.json(
    await saveAccountMock(owner, await readMock(request)), { status: 201 },
  ));
}
