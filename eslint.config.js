// @ts-check
import js from '@eslint/js';
import tseslint from 'typescript-eslint';

const API = 'supabase/functions/api';
const MODULES = [
  'tracer',
  'identity',
  'questions',
  'game',
  'engagement',
  'progress',
  'entitlements',
];

/** A module may only import another module through its index.ts. */
const moduleBoundaries = MODULES.map((self) => {
  const others = MODULES.filter((m) => m !== self).join('|');
  return {
    files: [`${API}/modules/${self}/**/*.ts`],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: `^(\\.\\./)+(${others})/(?!index\\.ts$)`,
              message: 'Import another module only through its index.ts.',
            },
            { regex: '^@sagax/shared/', message: "Import '@sagax/shared' only." },
          ],
        },
      ],
    },
  };
});

export default tseslint.config(
  { ignores: ['node_modules', 'coverage', 'supabase/.temp'] },
  js.configs.recommended,
  ...tseslint.configs.strict,
  {
    rules: {
      // noUncheckedIndexedAccess makes `arr[i]!` the honest way to read a known index.
      '@typescript-eslint/no-non-null-assertion': 'off',
      'no-restricted-imports': [
        'error',
        { patterns: [{ regex: '^@sagax/shared/', message: "Import '@sagax/shared' only." }] },
      ],
    },
  },
  ...moduleBoundaries,
);
