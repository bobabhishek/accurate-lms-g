/** @type {import('tailwindcss').Config} */
const config = {
  content: ['./app/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        mono: ['"Red Hat Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        canvas: '#F5F6F8',
        surface: '#FFFFFF',
        'surface-raised': '#F0F2F5',
        ink: '#14161A',
        'ink-secondary': '#4E5563',
        muted: '#687080',
        hairline: 'rgba(20, 22, 26, 0.08)',
        crimson: '#C81E2B',
        'crimson-hover': '#A81824',
        calibrated: '#16A34A',
      },
      transitionTimingFunction: {
        precision: 'cubic-bezier(0.22, 1, 0.36, 1)',
      },
    },
  },
  plugins: [],
};

export default config;
