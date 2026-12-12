import { deleteAccountMock, saveAccountMock } from '../../../../../lib/cloud-storage.js';
import { mockId, readMock, readText } from '../../../../../lib/http.js';
import { accountResponse } from '../../handler.js';

export const runtime = 'nodejs';

export function PATCH(request, { params }) {
  return accountResponse(async (owner) => Response.json(
    await saveAccountMock(owner, await readMock(request), mockId((await params).id)),
  ));
}

export function DELETE(request, { params }) {
  return accountResponse(async (owner) => {
    await readText(request, 1024);
    await deleteAccountMock(owner, mockId((await params).id));
    return new Response(null, { status: 204 });
  });
}
