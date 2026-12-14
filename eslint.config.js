import tseslint from 'typescript-eslint';
export default tseslint.config({ ignores: ['dist/**', '.local/**', 'node_modules/**'] }, ...tseslint.configs.recommended, { files: ['**/*.ts','**/*.tsx'], rules: { '@typescript-eslint/no-unused-vars': ['error', {argsIgnorePattern: '^_'}] } });
