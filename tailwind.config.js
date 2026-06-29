/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/**/*.{js,jsx,html}",
  ],
  theme: {
    extend: {
      colors: {
        'accent-blue': '#3b82f6',
        'accent-green': '#10b981',
        'accent-purple': '#8b5cf6',
        'accent-orange': '#f97316',
        'accent-red': '#ef4444',
        'accent-teal': '#14b8a6',
        'text-primary': '#f8fafc',
        'text-secondary': '#94a3b8',
      },
    },
  },
  plugins: [],
}
