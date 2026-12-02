/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        rapido: {
          50: '#FFFBEB',
          100: '#FFF3C4',
          200: '#FFE588',
          400: '#FFD53D',
          500: '#FFCA20',
          600: '#EAB308',
          700: '#CA8A04',
        },
        charcoal: {
          800: '#272324',
          900: '#18181B',
          950: '#111113',
        },
        brand: {
          50: '#FFFBEB',
          100: '#FFF3C4',
          200: '#FFE588',
          300: '#FFD53D',
          400: '#FFCA20',
          500: '#EAB308',
          600: '#CA8A04',
          700: '#1D4ED8',
          800: '#18181B',
          900: '#111113',
          950: '#0D0E12',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['Poppins', 'Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
