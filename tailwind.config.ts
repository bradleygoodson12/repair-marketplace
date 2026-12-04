import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        // Bee-inspired brand accent: gold/amber, used for every `brand-*` class.
        brand: {
          50: '#fffbea',
          100: '#fff3c4',
          200: '#fce588',
          300: '#fadb5f',
          400: '#f7c948',
          500: '#f0b429', // primary gold
          // 600/700/800 are darkened from the original hue-matched steps so
          // text-brand-6/700/800 meet WCAG AA contrast (4.5:1+) on white —
          // the originals (#de911d/#b06f12/#8a5a10) read as low as 2.57:1,
          // which is why this scale exists separately from 500's button gold.
          600: '#996413',
          700: '#865711',
          800: '#6f480e',
          900: '#754a12',
          950: '#432808',
        },
        // True neutral (vs. Tailwind's default blue-tinted gray) so every
        // existing `gray-*` class reads as black/white instead of corporate blue-gray.
        gray: {
          50: '#fafafa',
          100: '#f4f4f5',
          200: '#e4e4e7',
          300: '#d4d4d8',
          400: '#a1a1aa',
          500: '#71717a',
          600: '#52525b',
          700: '#3f3f46',
          800: '#27272a',
          900: '#18181b',
          950: '#09090b',
        },
      },
      fontFamily: {
        sans: ['var(--font-sans)', 'system-ui', 'sans-serif'],
        // Bold, geometric display face for marketing headlines/wordmark —
        // Inter stays the body/UI font everywhere else.
        display: ['var(--font-display)', 'var(--font-sans)', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};

export default config;
