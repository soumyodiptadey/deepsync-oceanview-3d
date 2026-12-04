/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        abyss: {
          950: '#02070d',
          900: '#05101b',
          850: '#071522',
          800: '#0a1b2a',
          700: '#10283b',
          600: '#173a54',
          500: '#205273'
        },
        panel: '#081827',
        'panel-border': '#173550',
        ocean: {
          cold: '#1e6fd9',
          mid: '#2fd0c8',
          warm: '#f2b134',
          hot: '#e0483e'
        },
        accent: {
          blue: '#38bdf8',
          cyan: '#22d3ee',
          indigo: '#818cf8',
          orange: '#f2994a',
          green: '#35d68a',
          red: '#ef5b5b'
        },
        muted: '#6f89a8',
        'muted-2': '#8fa6c2'
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace']
      },
      boxShadow: {
        panel: '0 0 0 1px rgba(125,211,252,0.05), 0 20px 60px rgba(0,0,0,0.38)',
        glow: '0 0 30px rgba(34,211,238,0.14)'
      }
    }
  },
  plugins: []
};
