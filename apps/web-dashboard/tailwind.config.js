/** @type {import('tailwindcss').Config} */
/* See DESIGN_GUIDE.md — do not drift without updating the guide. */
module.exports = {
  content: [
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    '../../packages/ui-dashboard/src/**/*.{js,ts,jsx,tsx}',
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#1A73E8',
          dark: '#3B82F6',
          foreground: '#FFFFFF',
        },
        success: {
          DEFAULT: '#28A745',
          dark: '#22C55E',
        },
        warning: {
          DEFAULT: '#FFC107',
          dark: '#F59E0B',
        },
        danger: {
          DEFAULT: '#DC3545',
          dark: '#EF4444',
        },
        surface: {
          DEFAULT: '#FFFFFF',
          muted: '#F1F3F5',
          dark: '#1A2234',
          'dark-muted': '#243047',
        },
        background: {
          DEFAULT: '#F8F9FA',
          dark: '#121826',
        },
        border: {
          DEFAULT: '#E9ECEF',
          dark: '#2D3B55',
        },
        brand: {
          DEFAULT: '#FF6B35',
          dark: '#FB923C',
        },
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui'],
      },
      borderRadius: {
        brand: '0.5rem',
      },
    },
  },
  plugins: [
    require('@tailwindcss/forms'),
    require('@tailwindcss/typography'),
  ],
};
