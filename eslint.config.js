import js from '@eslint/js';
import globals from 'globals';

export default [
    { ignores: ['node_modules/', 'utils/db/'] },
    js.configs.recommended,
    {
        languageOptions: {
            ecmaVersion: 'latest',
            sourceType: 'module',
            globals: { ...globals.nodeBuiltin }
        },
        rules: {
            'no-empty': ['error', { allowEmptyCatch: true }],
            'no-unused-vars': ['error', { args: 'none', caughtErrors: 'none' }]
        }
    }
];
