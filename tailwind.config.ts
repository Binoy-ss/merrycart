import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        cream: { 50: '#fdf9f2', 100: '#faf3e6', 200: '#f3e7d0' },
        wine: {
          50: '#fbf1f3', 100: '#f6dfe3', 200: '#eebfc8', 300: '#e093a3', 400: '#cc5f78',
          500: '#b53a58', 600: '#9a2a45', 700: '#7c2038', 800: '#651c31', 900: '#4f1626', 950: '#2e0a14',
        },
        gold: { 50: '#fbf7ea', 100: '#f5ecc8', 200: '#ecda95', 300: '#e1c35f', 400: '#d9b24c', 500: '#c9a03a', 600: '#a98228', 700: '#86641f' },
      },
      fontFamily: {
        serif: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      boxShadow: { soft: '0 10px 30px -12px rgba(79, 22, 38, 0.25)' },
    },
  },
  plugins: [],
};

export default config;
