import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: '#071B3A',
        midnight: '#0B2545',
        royal: '#1456A0',
        electric: '#278BFF',
        sky: '#65B8FF',
        ice: '#B9E2FF',
        mist: '#EAF3FC',
        ink: '#102A43',
      },
      fontFamily: {
        sans: ['-apple-system', 'BlinkMacSystemFont', 'SF Pro Display', 'Inter', 'Segoe UI', 'sans-serif'],
      },
      borderRadius: {
        '4xl': '2rem',
        '5xl': '2.75rem',
      },
      boxShadow: {
        glass: '0 8px 32px rgba(7,27,58,0.10), inset 0 1px 0 rgba(255,255,255,0.55)',
        'glass-lg': '0 24px 60px -12px rgba(7,27,58,0.28), inset 0 1px 0 rgba(255,255,255,0.6)',
        float: '0 18px 50px -12px rgba(20,86,160,0.35)',
      },
      keyframes: {
        floaty: {
          '0%,100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-8px)' },
        },
        fadeUp: {
          '0%': { opacity: '0', transform: 'translateY(14px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
      },
      animation: {
        floaty: 'floaty 6s ease-in-out infinite',
        fadeUp: 'fadeUp .5s cubic-bezier(.2,.8,.2,1) both',
        shimmer: 'shimmer 2.2s linear infinite',
      },
    },
  },
  plugins: [],
};
export default config;
