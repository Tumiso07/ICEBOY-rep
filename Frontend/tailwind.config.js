/** @type {import('tailwindcss').Config} */
// ICE BOY – minimal luxury theme. White / black / neutral first; brand blues used sparingly.
// Intentionally NO custom keyframes or animations.
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        navy: { DEFAULT: '#244783', 50: '#EEF2F9', 100: '#D9E2F1', 700: '#1C3866', 800: '#162C50', 900: '#0F1E37', 950: '#0A1426' },
        ice: { DEFAULT: '#368DB4', 50: '#EBF5FA', 100: '#CFE3F1' },
        teal: { DEFAULT: '#398EAA' },
        ink: '#111111',
        muted: '#6F6F6F',
        line: '#E6E6E6',
        stone: '#F1F1EF', // product photography background
        frost: '#F6F6F5', // neutral surface (admin + panels)
      },
      fontFamily: {
        display: ['Jost', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      letterSpacing: { widest2: '0.2em', luxe: '0.14em' },
      boxShadow: {
        soft: '0 8px 24px -16px rgba(0,0,0,.18)',
        lift: '0 16px 40px -20px rgba(0,0,0,.25)',
      },
    },
  },
  plugins: [],
};
