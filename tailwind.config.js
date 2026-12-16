/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ['selector', '[data-theme="dark"]'],
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        page: 'rgb(var(--rv-page) / <alpha-value>)',
        panel: 'rgb(var(--rv-panel) / <alpha-value>)',
        subtle: 'rgb(var(--rv-subtle) / <alpha-value>)',
        raised: 'rgb(var(--rv-raised) / <alpha-value>)',
        ink: 'rgb(var(--rv-ink) / <alpha-value>)',
        copy: 'rgb(var(--rv-copy) / <alpha-value>)',
        muted: 'rgb(var(--rv-muted) / <alpha-value>)',
        line: 'rgb(var(--rv-line) / <alpha-value>)',
        brand: 'rgb(var(--rv-brand) / <alpha-value>)',
        'brand-soft': 'rgb(var(--rv-brand-soft) / <alpha-value>)',
        focus: 'rgb(var(--rv-focus) / <alpha-value>)',
      },
    },
  },
  plugins: [],
}
