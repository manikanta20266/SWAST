import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}', './lib/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#F7F9F7',
        card: '#FFFFFF',
        ink: '#14231C',
        body: '#3A4A42',
        muted: '#5A6B62',
        line: '#DCE5DF',
        primary: {
          DEFAULT: '#1B5E43',
          dark: '#134534',
          soft: '#E6F0EA',
        },
        warning: {
          DEFAULT: '#A33B2E',
          soft: '#F8EAE7',
        },
      },
      borderRadius: {
        xl: '0.9rem',
        '2xl': '1.25rem',
      },
      fontFamily: {
        sans: [
          'system-ui',
          '-apple-system',
          'Segoe UI',
          'Noto Sans Kannada',
          'Noto Sans',
          'Roboto',
          'Helvetica Neue',
          'Arial',
          'sans-serif',
        ],
      },
      boxShadow: {
        card: '0 1px 2px rgba(20, 35, 28, 0.06), 0 8px 24px -16px rgba(20, 35, 28, 0.25)',
      },
    },
  },
  plugins: [],
};

export default config;
