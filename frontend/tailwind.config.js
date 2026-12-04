/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        abyss: {
          950: '#020810',
          900: '#061220',
          850: '#0a192b',
          800: '#0f2238',
          700: '#16304c',
          600: '#1f4469',
          500: '#295b8a'
        },
        panel: '#0a1828',
        'panel-border': 'rgba(255, 255, 255, 0.14)',
        ios: {
          blue: '#0A84FF',
          cyan: '#5AC8FA',
          teal: '#32ADE6',
          green: '#30D158',
          orange: '#FF9F0A',
          red: '#FF453A',
          indigo: '#5E5CE6',
          yellow: '#FFD60A'
        },
        accent: {
          blue: '#0A84FF',
          cyan: '#5AC8FA',
          indigo: '#5E5CE6',
          orange: '#FF9F0A',
          green: '#30D158',
          red: '#FF453A'
        },
        muted: '#8E9BAE',
        'muted-2': '#AEB8C6'
      },
      fontFamily: {
        sans: [
          '-apple-system',
          'BlinkMacSystemFont',
          '"SF Pro Display"',
          '"SF Pro Text"',
          'Inter',
          'ui-sans-serif',
          'system-ui',
          'sans-serif'
        ],
        mono: ['"SF Mono"', '"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace']
      },
      boxShadow: {
        panel: '0 20px 55px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.14)',
        glow: '0 0 28px rgba(10, 132, 255, 0.24)'
      }
    }
  },
  plugins: []
};
