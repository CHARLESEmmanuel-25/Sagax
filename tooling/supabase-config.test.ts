import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

it('the api function does not require a Supabase JWT at the gateway (verify_jwt = false)', () => {
  const withoutComments = readFileSync('supabase/config.jsonc', 'utf8').replace(
    /^\s*\/\/.*$/gm,
    '',
  );
  expect(withoutComments).toMatch(
    /"functions"\s*:\s*\{\s*"api"\s*:\s*\{\s*"verify_jwt"\s*:\s*false\s*\}/,
  );
});
