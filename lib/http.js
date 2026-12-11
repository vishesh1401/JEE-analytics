import { validateMock } from './analytics.js';
import { InputError } from './csv.js';

export const MAX_CSV_BYTES = 5 * 1024 * 1024;

export async function readText(request, limit) {
  const origin = request.headers.get('origin');
  const url = new URL(request.url);
  const host = request.headers.get('host') ?? url.host;
  // Next can normalize the URL's host even when the browser uses the loopback IP.
  if (origin && origin !== `${url.protocol}//${host}`) {
    throw new InputError('Open the app locally to make this change.', 403);
  }
  if (Number(request.headers.get('content-length')) > limit) {
    throw new InputError('The uploaded content is too large.', 413);
  }
  if (!request.body) return '';
  const reader = request.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  const parts = [];
  let size = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > limit) {
        await reader.cancel();
        throw new InputError('The uploaded content is too large.', 413);
      }
      parts.push(decoder.decode(value, { stream: true }));
    }
    return parts.join('') + decoder.decode();
  } catch (error) {
    if (error instanceof InputError) throw error;
    throw new InputError('Send the content as UTF-8 and try again.');
  } finally {
    reader.releaseLock();
  }
}

export async function readMock(request) {
  const text = await readText(request, 256 * 1024);
  let input;
  try {
    input = JSON.parse(text);
  } catch {
    throw new InputError('The mock details could not be read.');
  }
  const { errors, record } = validateMock(input);
  if (Object.keys(errors).length) {
    throw new InputError('Check the mock details and try again.', 400, Object.values(errors));
  }
  return record;
}

export function mockId(id) {
  const number = Number(id);
  if (!/^\d+$/.test(id) || !Number.isSafeInteger(number) || number < 1) {
    throw new InputError('Choose a saved mock from History.', 404);
  }
  return number;
}

export function respondError(error) {
  if (error instanceof InputError) {
    return Response.json({ error: error.message, details: error.details }, { status: error.status });
  }
  console.error(error);
  return Response.json({ error: 'Could not complete the database operation. Try again.' }, { status: 500 });
}
