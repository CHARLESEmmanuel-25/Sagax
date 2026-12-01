// @ts-check
import js from '@eslint/js';
import tseslint from 'typescript-eslint';

const SHARED_DEEP = { regex: '^@sagax/shared/', message: "Import '@sagax/shared' only." };
const VIA_INDEX = 'Import another module only through its index.ts.';

/** Back and front: a module may only import another module through its index.ts. */
const AREAS = [
  {
    root: 'supabase/functions/api',
    modules: ['tracer', 'identity', 'questions', 'game', 'engagement', 'progress', 'entitlements'],
  },
  {
    root: 'apps/mobile/src',
    modules: [
      'api',
      'auth',
      'onboarding',
      'game',
      'engagement',
      'mascot',
      'progress',
      'paywall',
      'reminders',
      'settings',
      'tracer',
      'ui',
    ],
  },
];

const moduleBoundaries = AREAS.flatMap(({ root, modules }) => [
  ...modules.map((self) => {
    const others = modules.filter((m) => m !== self).join('|');
    return {
      files: [`${root}/modules/${self}/**/*.{ts,tsx}`],
      rules: {
        'no-restricted-imports': [
          'error',
          {
            patterns: [
              { regex: `^(\\.\\./)+(${others})/(?!index\\.ts$)`, message: VIA_INDEX },
              SHARED_DEEP,
            ],
          },
        ],
      },
    };
  }),
  // Front screens (Expo Router) use modules through their public API only.
  {
    files: [`${root}/app/**/*.{ts,tsx}`],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [{ regex: 'modules/[^/]+/(?!index\\.ts$)', message: VIA_INDEX }, SHARED_DEEP] },
      ],
    },
  },
]);

export default tseslint.config(
  {
    ignores: [
      '**/node_modules',
      'coverage',
      'supabase/.temp',
      'apps/mobile/.expo',
      'apps/mobile/dist',
      'apps/mobile/metro.config.js', // CommonJS, required by Metro
      'docs',
    ],
  },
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
  // Front composition root (src/*.ts[x]): modules through their public API only.
  {
    files: ['apps/mobile/src/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [{ regex: 'modules/[^/]+/(?!index\\.ts$)', message: VIA_INDEX }, SHARED_DEEP] },
      ],
    },
  },
);
