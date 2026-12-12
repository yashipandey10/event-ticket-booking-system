import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';

export default defineConfig(
  globalIgnores([
    '**/dist/**',
    '**/coverage/**',
    '**/test-results/**',
    '**/test-reports/**',
    '**/playwright-report/**',
    'prompts/**',
  ]),
  js.configs.recommended,
  tseslint.configs.recommended,
);
