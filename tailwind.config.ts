import type { Config } from 'tailwindcss'

const config: Config = {
  darkMode: ['class'],
  content: [
    './pages/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    './app/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        primary: {
          DEFAULT: 'hsl(var(--primary))',
          foreground: 'hsl(var(--primary-foreground))',
        },
        secondary: {
          DEFAULT: 'hsl(var(--secondary))',
          foreground: 'hsl(var(--secondary-foreground))',
        },
        muted: {
          DEFAULT: 'hsl(var(--muted))',
          foreground: 'hsl(var(--muted-foreground))',
        },
        accent: {
          DEFAULT: 'hsl(var(--accent))',
          foreground: 'hsl(var(--accent-foreground))',
        },
        paper: 'var(--site-bg)',
        surface: 'var(--site-surface)',
        ink: 'var(--site-fg)',
        mutedink: 'var(--site-muted)',
        line: 'var(--site-border)',
        vermilion: 'var(--site-accent)',
        onaccent: 'var(--site-on-accent)',
        wash: 'var(--wash)',
        forest: 'var(--forest)',
        ochre: 'var(--ochre)',
        blush: 'var(--blush)',
      },
      fontFamily: {
        display: ['var(--display-font)'],
        mono: ['var(--mono-font)'],
        sans: ['var(--site-font)'],
      },
      borderRadius: {
        site: 'var(--site-radius)',
        lg: 'var(--site-radius)',
        md: 'calc(var(--radius) - 1px)',
        sm: 'calc(var(--radius) - 2px)',
      },
    },
  },
  plugins: [require('tailwindcss-animate')],
}

export default config
