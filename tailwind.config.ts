import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          DEFAULT: '#0E1A2B',
          soft: '#16263E',
          slate: '#4F647B',
        },
        track: {
          orange: '#F2542D',
          orangeHover: '#D9431F',
          blue: '#1D6FE8',
          canvas: '#F3F5F8',
          border: '#E2E8F0',
        },
      },
      fontFamily: {
        heading: ['var(--font-barlow-condensed)', 'sans-serif'],
        sans: ['var(--font-inter)', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};

export default config;
