import js from '@eslint/js'
import globals from 'globals'
export default [
  { ignores: ['public/*.mjs', 'public/csv.js', 'node_modules/**'] },
  js.configs.recommended,
  {
    files: ['**/*.js'],
    languageOptions: {
      ecmaVersion: 'latest',
      globals: { ...globals.browser, ...globals.node, ...globals.serviceworker },
    },
  },
]
