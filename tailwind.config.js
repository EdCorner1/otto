/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './lib/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        canvas: '#fafaf9',
        surface: '#ffffff',
        ink: '#18181b',
        muted: '#6b6b6b',
        border: '#e7e5e0',
        accent: '#ccff00',
        'accent-hover': '#b8e600',
        'accent-soft': '#f5ffd9',
      },
      fontFamily: {
        display: ['var(--font-bricolage)', '"Bricolage Grotesque"', 'system-ui', 'sans-serif'],
        sans: ['var(--font-open-sans)', '"Open Sans"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 1px 2px rgba(24, 24, 27, 0.04), 0 4px 16px rgba(24, 24, 27, 0.04)',
        card: '0 1px 3px rgba(24, 24, 27, 0.05), 0 10px 28px rgba(24, 24, 27, 0.06)',
        elevated: '0 4px 14px rgba(24, 24, 27, 0.06), 0 22px 48px rgba(24, 24, 27, 0.09)',
        accent: '0 6px 24px rgba(204, 255, 0, 0.38)',
      },
    },
  },
  plugins: [],
}
