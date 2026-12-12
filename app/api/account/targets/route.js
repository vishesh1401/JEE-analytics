import { parseTargetDefaults } from '../../../../lib/analytics.js';
import { setAccountTargets } from '../../../../lib/cloud-storage.js';
import { InputError } from '../../../../lib/csv.js';
import { readText } from '../../../../lib/http.js';
import { accountResponse } from '../handler.js';

export const runtime = 'nodejs';

export function PUT(request) {
  return accountResponse(async (owner) => {
    const text = await readText(request, 1024);
    let input;
    try {
      input = JSON.parse(text);
    } catch {
      throw new InputError('The target scores could not be read.');
    }
    const targets = parseTargetDefaults(input);
    if (!targets) throw new InputError('Enter a whole number from 0 to 100 for each subject.');
    return Response.json(await setAccountTargets(owner, targets));
  });
}
