import tseslint from 'typescript-eslint'
import reactHooks from 'eslint-plugin-react-hooks'

export default tseslint.config(
  // Solo el código del proyecto: fuera el build, las dependencias, las muestras de exportación y los
  // archivos que otras herramientas generan en .github/modernize (los ignora también git).
  { ignores: ['dist', 'node_modules', 'tmp-export-samples', '.github/modernize'] },
  ...tseslint.configs.strict,
  reactHooks.configs.flat.recommended,
  {
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      // Permite descartar propiedades con `_nombre` al desestructurar.
      '@typescript-eslint/no-unused-vars': ['error', { varsIgnorePattern: '^_', argsIgnorePattern: '^_' }],
    },
  },
)
