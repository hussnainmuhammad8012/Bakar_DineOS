/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './src/**/*.{js,ts,jsx,tsx}',
    '../../packages/ui-dashboard/src/**/*.{js,ts,jsx,tsx}',
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        brand: {
          500: '#10b981', // Emerald for Super Admin
          600: '#059669',
        },
        surface: {
          DEFAULT: '#0f172a',
          2:       '#1e293b',
        },
      },
    },
  },
  plugins: [
    require('@tailwindcss/forms'),
  ],
};
