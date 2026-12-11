import { deleteMock, saveMock } from '../../../../lib/database.js';
import { mockId, readMock, readText, respondError } from '../../../../lib/http.js';

export const runtime = 'nodejs';

export async function PATCH(request, { params }) {
  try {
    return Response.json(saveMock(await readMock(request), mockId((await params).id)));
  } catch (error) {
    return respondError(error);
  }
}

export async function DELETE(request, { params }) {
  try {
    await readText(request, 1024);
    deleteMock(mockId((await params).id));
    return new Response(null, { status: 204 });
  } catch (error) {
    return respondError(error);
  }
}
