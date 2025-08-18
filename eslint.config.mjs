import js from '@eslint/js';
import globals from 'globals';
import { defineConfig } from 'eslint/config';

import tsParser from '@typescript-eslint/parser';
import tsPlugin from '@typescript-eslint/eslint-plugin';
import configPrettier from 'eslint-config-prettier';
// Import Jest ESLint config
import jest from 'eslint-plugin-jest';

export default defineConfig([
	// Replicate `extends: ["eslint:recommended"]`
	js.configs.recommended,
	// Replicate `extends: ["prettier"]`
	configPrettier,
	{
		ignores: [
			'**/dist',
			'**/node_modules',
			'**/out',
			'**/coverage',
			'**/build',
			'**/lib',
			'jest.config.ts',
			'tailwind.config.js',
			'**/tests',
		],
	},
	{
		files: ['**/*.test.js', '**/*.spec.js', '**/*.test.ts', '**/*.spec.ts'],
		...jest.configs['flat/recommended'],
		languageOptions: {
			globals: {
				...globals.jest,
			},
		},
		rules: {
			...jest.configs['flat/recommended'].rules,
		},
	},
	{
		// This single block now handles all JS/TS files and their rules.
		files: ['**/*.ts', '**/*.tsx', '**/*.js', '**/*.jsx', '**/*.cjs', '**/*.mjs'],
		languageOptions: {
			globals: {
				...globals.node,
				...globals.jest,
			},
			parser: tsParser,
			parserOptions: {
				ecmaFeatures: {
					jsx: true,
				},
				ecmaVersion: 'latest',
				sourceType: 'module',
			},
		},
		plugins: {
			// The TypeScript plugin is now correctly associated with its rules.
			'@typescript-eslint': tsPlugin,
		},
		rules: {
			// Merged rules from all previous blocks
			'no-undef': 'off',
			'no-redeclare': 'error',
			'eol-last': ['error', 'always'],
			'newline-before-return': 'error',
			camelcase: 'error',
			'no-var': 'error',
			'prefer-const': 'error',
			'space-before-function-paren': [
				'error',
				{
					anonymous: 'always',
					named: 'never',
					asyncArrow: 'always',
				},
			],
			'space-before-blocks': ['error', 'always'],
			'func-call-spacing': ['error', 'never'],
			'arrow-spacing': [
				'error',
				{
					before: true,
					after: true,
				},
			],
			'for-direction': 'error',
			'getter-return': 'error',
			//'no-await-in-loop': 'error',
			//'no-console': 'warn',
			'no-constant-condition': 'warn',
			'no-loss-of-precision': 'error',
			'no-promise-executor-return': 'error',
			'no-template-curly-in-string': 'error',
			'no-unreachable': 'warn',
			'no-unreachable-loop': 'error',
			'class-methods-use-this': 'off',
			'consistent-return': 'off',
			curly: 'error',
			'default-param-last': 'error',
			'dot-notation': 'error',
			eqeqeq: 'error',
			'grouped-accessor-pairs': 'error',
			'no-caller': 'error',
			'no-alert': 'error',
			'no-constructor-return': 'error',
			'no-else-return': 'error',
			'no-empty-function': [
				'error',
				{
					allow: ['constructors'],
				},
			],
			'no-eq-null': 'error',
			'no-extend-native': 'error',
			'no-extra-bind': 'error',
			'no-loop-func': 'error',
			'no-multi-spaces': 'error',
			'no-return-assign': 'error',
			'no-return-await': 'error',
			'no-throw-literal': 'error',
			'no-unmodified-loop-condition': 'error',
			'no-useless-concat': 'error',
			'no-useless-escape': 'error',
			'no-warning-comments': 'warn',
			'prefer-promise-reject-errors': 'error',
			'require-await': 'error',
			yoda: 'error',
			'block-spacing': 'error',
			'comma-spacing': [
				'error',
				{
					before: false,
					after: true,
				},
			],
			'comma-style': ['error', 'last'],
			'key-spacing': [
				'error',
				{
					beforeColon: false,
					afterColon: true,
				},
			],
			'linebreak-style': ['error', 'unix'],
			'lines-between-class-members': [
				'error',
				'always',
				{
					exceptAfterSingleLine: true,
				},
			],
			'new-cap': [
				'error',
				{
					newIsCap: true,
				},
			],
			'no-lonely-if': 'error',
			'no-multi-assign': 'error',
			'no-multiple-empty-lines': [
				'error',
				{
					max: 3,
					maxEOF: 0,
				},
			],
			'no-negated-condition': 'error',
			'no-unneeded-ternary': 'error',
			'no-whitespace-before-property': 'error',
			'one-var': ['error', 'never'],
			'one-var-declaration-per-line': ['error', 'always'],
			'prefer-object-spread': 'error',
			'semi-spacing': 'error',
			'semi-style': ['error', 'last'],
			'space-unary-ops': 'error',
			'arrow-parens': ['error', 'always'],
			'constructor-super': 'error',
			'no-class-assign': 'error',
			'no-confusing-arrow': 'error',
			'prefer-arrow-callback': [
				'warn',
				{
					allowNamedFunctions: true,
				},
			],
			'prefer-rest-params': 'warn',
			'prefer-spread': 'error',
			'prefer-template': 'warn',
			'rest-spread-spacing': ['error', 'never'],
			'template-curly-spacing': 'error',
			'max-depth': ['warn', 8],
			'space-infix-ops': ['error'],

			// TypeScript-specific:
			'@typescript-eslint/no-var-requires': 'off',
			'no-unused-vars': 'off',
			'@typescript-eslint/no-unused-vars': [
				'warn',
				{
					vars: 'all',
					args: 'after-used',
					ignoreRestSiblings: false,
				},
			],
			'no-use-before-define': 'off',
			'@typescript-eslint/no-use-before-define': 'off',
			'@typescript-eslint/no-empty-function': [
				'error',
				{
					allow: ['private-constructors'],
				},
			],
			'@typescript-eslint/no-explicit-any': 'warn',
		},
	},
]);
