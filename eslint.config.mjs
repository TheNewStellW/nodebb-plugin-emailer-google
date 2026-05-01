import js from '@eslint/js';
import globals from 'globals';

export default [
	js.configs.recommended,
	{
		languageOptions: {
			ecmaVersion: 2022,
			sourceType: 'commonjs',
			globals: { ...globals.node },
		},
		linterOptions: {
			reportUnusedDisableDirectives: true,
		},
		rules: {
			'no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' }],
			'no-empty': ['error', { allowEmptyCatch: true }],
			'prefer-const': 'error',
			'no-var': 'error',
			'object-shorthand': 'error',
		},
	},
	{
		files: ['static/lib/**/*.js'],
		languageOptions: {
			sourceType: 'script',
			ecmaVersion: 2018,
			globals: {
				...globals.browser,
				define: 'readonly',
				require: 'readonly',
				config: 'readonly',
				socket: 'readonly',
				app: 'readonly',
				$: 'readonly',
				jQuery: 'readonly',
			},
		},
		rules: {
			'no-var': 'off',
			'prefer-const': 'off',
		},
	},
	{
		files: ['test/**/*.js'],
		languageOptions: {
			globals: { ...globals.node },
		},
	},
	{
		files: ['**/*.mjs', 'eslint.config.mjs'],
		languageOptions: { sourceType: 'module', ecmaVersion: 2022 },
	},
	{
		ignores: ['node_modules/**', '.git/**', 'static/lib/admin.min.js'],
	},
];
