/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Noto Sans Bengali"', 'system-ui', 'sans-serif'],
      },
      colors: {
        ink: '#12332f',
        canvas: '#f4fbf8',
      },
      boxShadow: {
        soft: '0 12px 32px -16px rgba(15, 118, 110, 0.35)',
        lift: '0 18px 45px -20px rgba(15, 118, 110, 0.55)',
      },
      keyframes: {
        rise: {
          '0%': { opacity: '0', transform: 'translateY(10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: {
        rise: 'rise 360ms ease-out both',
      },
    },
  },
  plugins: [],
};
