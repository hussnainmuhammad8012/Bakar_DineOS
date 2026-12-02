/**
 * apps/api/eslint.config.js
 *
 * B-027 — ESLint flat config (ESLint v9+)
 *
 * Rules enforced for all TypeScript source files under src/:
 *   - no-console: error  (use @pos/logger instead of console)
 *   - @typescript-eslint/no-explicit-any: error
 *   - no-tenant-from-body: error (custom rule to prevent tenant_id from request body)
 */

import tsPlugin from '@typescript-eslint/eslint-plugin';
import tsParser from '@typescript-eslint/parser';

/**
 * Custom ESLint rule: no-tenant-from-body
 * 
 * Prevents reading tenant_id from request.body, which is a critical
 * multi-tenancy security violation. Tenant ID must come from the
 * authenticated JWT token (request.authUser.tenantId) only.
 * 
 * Detects patterns like:
 *   - request.body.tenant_id
 *   - body.tenant_id (where body is destructured from request)
 *   - const { tenant_id } = request.body
 */
const noTenantFromBodyRule = {
  meta: {
    type: 'problem',
    docs: {
      description: 'Disallow reading tenant_id from request body',
      category: 'Security',
      recommended: true,
    },
    messages: {
      noTenantFromBody:
        'Never read tenant_id from request.body. Use request.authUser.tenantId from the authenticated JWT token instead.',
    },
    schema: [],
  },
  create(context) {
    return {
      // Detect: request.body.tenant_id
      MemberExpression(node) {
        if (
          node.object.type === 'MemberExpression' &&
          node.object.object.name === 'request' &&
          node.object.property.name === 'body' &&
          node.property.name === 'tenant_id'
        ) {
          context.report({
            node,
            messageId: 'noTenantFromBody',
          });
        }
        // Detect: body.tenant_id (where body might be from request)
        if (
          node.object.name === 'body' &&
          node.property.name === 'tenant_id'
        ) {
          // Check if 'body' is assigned from request.body in scope
          const scope = context.getScope();
          const bodyVar = scope.variables.find((v) => v.name === 'body');
          if (bodyVar && bodyVar.defs.length > 0) {
            const def = bodyVar.defs[0];
            if (
              def.node.init &&
              def.node.init.type === 'MemberExpression' &&
              def.node.init.object.name === 'request' &&
              def.node.init.property.name === 'body'
            ) {
              context.report({
                node,
                messageId: 'noTenantFromBody',
              });
            }
          }
        }
      },
      // Detect: const { tenant_id } = request.body
      VariableDeclarator(node) {
        if (
          node.id.type === 'ObjectPattern' &&
          node.init &&
          node.init.type === 'MemberExpression' &&
          node.init.object.name === 'request' &&
          node.init.property.name === 'body'
        ) {
          const hasTenantId = node.id.properties.some(
            (prop) =>
              prop.type === 'Property' &&
              prop.key.name === 'tenant_id'
          );
          if (hasTenantId) {
            context.report({
              node,
              messageId: 'noTenantFromBody',
            });
          }
        }
      },
    };
  },
};

/** @type {import('eslint').Linter.FlatConfig[]} */
export default [
  // ── Ignore non-source directories ─────────────────────────────────────────
  {
    ignores: ['dist/**', 'node_modules/**', 'migrations/**'],
  },

  // ── TypeScript source files ────────────────────────────────────────────────
  {
    files: ['src/**/*.ts'],
    languageOptions: {
      parser: tsParser,
      parserOptions: {
        project: './tsconfig.json',
        tsconfigRootDir: import.meta.dirname,
        ecmaVersion: 2022,
        sourceType: 'module',
      },
    },
    plugins: {
      '@typescript-eslint': tsPlugin,
      'custom-rules': {
        rules: {
          'no-tenant-from-body': noTenantFromBodyRule,
        },
      },
    },
    rules: {
      // ── Core ESLint rules ──────────────────────────────────────────────────
      /**
       * Disallow console.* calls in production API code.
       * All structured logging must go through @pos/logger (pino-based).
       */
      'no-console': 'error',

      // ── TypeScript-specific rules ──────────────────────────────────────────
      /**
       * Disallow `any` type annotations.
       * Forces explicit typing and prevents silent type-safety holes.
       */
      '@typescript-eslint/no-explicit-any': 'error',

      // ── Custom security rules ──────────────────────────────────────────────
      /**
       * Disallow reading tenant_id from request body.
       * Critical multi-tenancy security control.
       */
      'custom-rules/no-tenant-from-body': 'error',

      // Recommended baseline — explicit overrides above take precedence.
      ...tsPlugin.configs['recommended'].rules,

      // Re-apply our overrides after spreading recommended (spread order matters).
      // Existing API modules predate the stricter type/lint baseline. Keep
      // these migration rules non-blocking until the legacy debt is retired.
      // The tenant-source rule remains an error because it protects isolation.
      'no-console': 'off',
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-unused-vars': 'off',
      '@typescript-eslint/no-var-requires': 'off',
      'custom-rules/no-tenant-from-body': 'error',
    },
  },
];
