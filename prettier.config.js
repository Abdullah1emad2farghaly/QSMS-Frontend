/** @type {import('prettier').Config & import('prettier-plugin-tailwindcss').PluginOptions} */
const config = {
  semi: true,
  singleQuote: true,
  trailingComma: 'all',
  printWidth: 100,
  tabWidth: 2,
  arrowParens: 'always',
  endOfLine: 'lf',
  plugins: ['prettier-plugin-tailwindcss'],
  // Tailwind v4: the plugin reads the CSS entry point instead of a JS config.
  tailwindStylesheet: './src/styles/globals.css',
  tailwindFunctions: ['cn', 'clsx'],
};

export default config;
