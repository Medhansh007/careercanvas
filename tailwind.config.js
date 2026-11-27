/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ivory: '#F8F5EF',
        beige: '#EDE5D8',
        sky: '#B9D8F0',
        powder: '#DCEBF6',
        gold: { DEFAULT: '#D6B878', deep: '#B08F4C', soft: '#EFE1C2' },
        ink: { DEFAULT: '#243449', soft: '#3B4E66', deep: '#1A2637' },
        muted: '#718096',
        card: '#FFFEFC',
      },
      fontFamily: {
        display: ['Fraunces', 'Georgia', 'Cambria', 'serif'],
        sans: ['Manrope', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      borderRadius: {
        '4xl': '2rem',
        '5xl': '2.75rem',
      },
      boxShadow: {
        soft: '0 1px 2px rgba(36,52,73,0.04), 0 12px 30px -14px rgba(36,52,73,0.16)',
        lift: '0 2px 4px rgba(36,52,73,0.05), 0 26px 50px -22px rgba(36,52,73,0.28)',
        gold: '0 10px 40px -12px rgba(214,184,120,0.55)',
        inset: 'inset 0 1px 0 rgba(255,255,255,0.7)',
      },
      keyframes: {
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-10px)' },
        },
        drift: {
          '0%, 100%': { transform: 'translate3d(0,0,0) scale(1)' },
          '33%': { transform: 'translate3d(3%, -4%, 0) scale(1.06)' },
          '66%': { transform: 'translate3d(-3%, 3%, 0) scale(0.97)' },
        },
        dash: {
          to: { strokeDashoffset: '-1000' },
        },
        shimmer: {
          '100%': { transform: 'translateX(100%)' },
        },
        pulseSoft: {
          '0%, 100%': { opacity: '0.55' },
          '50%': { opacity: '1' },
        },
      },
      animation: {
        float: 'float 7s ease-in-out infinite',
        drift: 'drift 24s ease-in-out infinite',
        dash: 'dash 14s linear infinite',
        shimmer: 'shimmer 1.8s ease-in-out infinite',
        pulseSoft: 'pulseSoft 4s ease-in-out infinite',
      },
    },
  },
  plugins: [],
}
