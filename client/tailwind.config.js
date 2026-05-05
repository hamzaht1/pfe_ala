/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        // Sémantique — alignée sur la charte hotel (Vuexy)
        background: '#f8f7fa',
        foreground: '#2f2b3d',
        card: '#ffffff',
        muted: {
          DEFAULT: '#f3f2f3',
          foreground: '#97959e',
        },
        border: '#e6e6e8',
        input: '#acaab1',
        ring: '#7367f0',

        // Sidebar foncé
        sidebar: {
          DEFAULT: '#2f3349',
          foreground: '#cfcde4',
          accent: 'rgba(115, 103, 240, 0.16)',
          border: 'rgba(207, 205, 228, 0.12)',
        },

        // Brand violet (primary)
        brand: {
          50: '#f5f4ff',
          100: '#ebeaff',
          200: '#d6d4ff',
          300: '#b8b3ff',
          400: '#9690fa',
          500: '#7367f0',
          600: '#5e50ee',
          700: '#4839c4',
          800: '#3b2e9a',
          900: '#2d2374',
        },
        success: {
          50: '#ecfdf5',
          100: 'rgba(40, 199, 111, 0.16)',
          500: '#28c76f',
          600: '#21a85c',
          700: '#1c8c4d',
        },
        warning: {
          50: '#fff8eb',
          100: 'rgba(255, 159, 67, 0.16)',
          500: '#ff9f43',
          600: '#f08a2c',
          700: '#cc6b1e',
        },
        danger: {
          50: '#fef2f2',
          100: 'rgba(255, 76, 81, 0.16)',
          500: '#ff4c51',
          600: '#e23a3f',
          700: '#b53536',
        },
        info: {
          50: '#ecfeff',
          100: 'rgba(0, 186, 209, 0.16)',
          500: '#00bad1',
          600: '#0b9eb1',
          700: '#08828f',
        },
        // Gris (Vuexy ink)
        ink: {
          50: '#f8f7fa',
          100: '#f3f2f3',
          200: '#e6e6e8',
          300: '#d3d2d6',
          400: '#acaab1',
          500: '#97959e',
          600: '#6e6b7b',
          700: '#5e5873',
          800: '#373744',
          900: '#2f2b3d',
        },
      },
      fontFamily: {
        sans: ['"Public Sans"', '"Inter"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        // Ombre Vuexy : douce, teintée 47,43,61
        xs: '0 0.0625rem 0.375rem 0 rgba(47, 43, 61, 0.16)',
        card: '0 0.1875rem 0.75rem 0 rgba(47, 43, 61, 0.10)',
        'card-hover': '0 0.25rem 1.125rem 0 rgba(47, 43, 61, 0.18)',
        sidebar: '0 0 15px 0 rgba(47, 43, 61, 0.05)',
        topbar: '0 0.125rem 0.5rem 0 rgba(47, 43, 61, 0.08)',
      },
      borderRadius: {
        DEFAULT: '0.375rem',
        md: '0.375rem',
        lg: '0.5rem',
        xl: '0.625rem',
      },
    },
  },
  plugins: [],
};
