import eslint from '@eslint/js';
import prettier from 'eslint-config-prettier';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: [
      '**/dist/**',
      '**/node_modules/**',
      '**/.prisma/**',
      '.recette/**',
      'api/prisma/migrations/**',
      '**/*.config.*',
    ],
  },
  eslint.configs.recommended,
  {
    // Code source TypeScript : base recommandée + règles type-aware ciblées
    // sur la sécurité asynchrone (le point faible du code généré par IA).
    files: ['api/src/**/*.ts', 'web/src/**/*.{ts,tsx}'],
    extends: [tseslint.configs.recommended],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      // Toute liste passe par le composant du socle (ADR 0013) : présentes ET à venir.
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'react-admin',
              importNames: [
                'List',
                'Datagrid',
                'DatagridConfigurable',
                'SimpleList',
                'InfiniteList',
                'ListGuesser',
              ],
              message: 'Utiliser le composant de liste du socle (web/src/DataList.tsx, ADR 0013).',
            },
          ],
        },
      ],
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/no-misused-promises': 'error',
      '@typescript-eslint/await-thenable': 'error',
    },
  },
  {
    // Scripts Node simples (hook de gouvernance) : pas de type-checking.
    files: ['tools/**/*.mjs'],
    languageOptions: {
      sourceType: 'module',
      ecmaVersion: 2024,
      globals: { ...globals.node, fetch: 'readonly', AbortController: 'readonly' },
    },
  },
  {
    // Tests E2E Playwright : parser TS sans type-checking, globals Node.
    files: ['e2e/**/*.ts'],
    extends: [tseslint.configs.recommended],
    languageOptions: { globals: globals.node },
  },
  prettier,
);
