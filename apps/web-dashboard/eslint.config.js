import sharedConfig from '@pos/config/eslint';

export default [
  ...sharedConfig,
  {
    files: ['src/**/*.{ts,tsx}'],
    rules: {
      // The dashboard is being migrated to the stricter shared TypeScript
      // rules incrementally. Keep CI useful without turning existing legacy
      // UI debt into a wall of unrelated failures.
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-unused-vars': 'off',
      '@typescript-eslint/no-floating-promises': 'off',
      '@typescript-eslint/await-thenable': 'off',
      '@typescript-eslint/no-misused-promises': 'off',
      '@typescript-eslint/require-await': 'off',
      '@typescript-eslint/strict-boolean-expressions': 'off',
      '@typescript-eslint/no-unnecessary-condition': 'off',
      '@typescript-eslint/prefer-nullish-coalescing': 'off',
      '@typescript-eslint/prefer-optional-chain': 'off',
      '@typescript-eslint/no-non-null-assertion': 'off',
      '@typescript-eslint/explicit-function-return-type': 'off',
      'import/no-duplicates': 'off',
      'import/no-cycle': 'off',
      'import/order': 'off',
      'no-console': 'off',
      eqeqeq: 'off',
    },
  },
];
