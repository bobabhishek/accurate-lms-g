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
        canvas: '#F5F2F3',
        surface: '#FFFFFF',
        'surface-raised': '#EDE9EA',
        'dark-surface': '#27272A',
        ink: '#18181B',
        'ink-secondary': '#4E5563',
        muted: '#64748B',
        hairline: '#E4E0E2',
        crimson: '#C8102E',
        'crimson-hover': '#A50D26',
        'brand-rose': '#FFF1F3',
        'brand-rose-accent': '#FDE8EC',
        calibrated: '#15803D',
      },
      transitionTimingFunction: {
        precision: 'cubic-bezier(0.22, 1, 0.36, 1)',
      },
    },
  },
  plugins: [],
};

export default config;
