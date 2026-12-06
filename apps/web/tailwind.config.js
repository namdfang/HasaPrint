import tailwindcssAnimate from 'tailwindcss-animate';

/** @type {import('tailwindcss').Config} */
export default {
  mode: 'jit',
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  purge: ['./src/**/*.{js,jsx,ts,tsx}', './public/index.html'],
  theme: {
    extend: {
      colors: {
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        secondary: {
          DEFAULT: 'hsl(var(--secondary))',
          foreground: 'hsl(var(--secondary-foreground))',
        },
        destructive: {
          DEFAULT: 'hsl(var(--destructive))',
          foreground: 'hsl(var(--destructive-foreground))',
        },
        muted: {
          DEFAULT: 'hsl(var(--muted))',
          foreground: 'hsl(var(--muted-foreground))',
        },
        accent: {
          DEFAULT: 'hsl(var(--accent))',
          foreground: 'hsl(var(--accent-foreground))',
        },
        popover: {
          DEFAULT: 'hsl(var(--popover))',
          foreground: 'hsl(var(--popover-foreground))',
        },
        card: {
          DEFAULT: 'hsl(var(--card))',
          foreground: 'hsl(var(--card-foreground))',
        },
        // HasaPrint blue (tinh thần apple.com). 500/600 là màu chính, 400 dùng cho dark mode, 700 cho link.
        primary: {
          50: '#F0F7FF',
          100: '#DDEDFF',
          200: '#B9DAFF',
          300: '#86BFFF',
          400: '#2997FF',
          500: '#0077ED',
          600: '#0071E3',
          700: '#0066CC',
          800: '#004F9E',
          900: '#003870',
          DEFAULT: 'hsl(var(--primary))',
          foreground: 'hsl(var(--primary-foreground))',
        },
        // `copper` (giá trị xanh da trời) chỉ còn cho file Dropship/Stock không được sửa. Code mới dùng `sky-*` có sẵn của Tailwind.
        copper: {
          50: '#EEFAFF',
          100: '#D7F2FE',
          200: '#B0E5FD',
          300: '#7DD3FA',
          400: '#47BDF3',
          500: '#1EA6E6',
          600: '#0F87C4',
          700: '#0E6C9E',
          800: '#105A82',
          900: '#123C55',
          DEFAULT: '#1EA6E6',
        },
        surface: {
          base: 'rgb(var(--surface-base) / <alpha-value>)',
          raised: 'rgb(var(--surface-raised) / <alpha-value>)',
          subtle: 'rgb(var(--surface-subtle) / <alpha-value>)',
          overlay: 'rgb(var(--surface-overlay) / <alpha-value>)',
          border: 'rgb(var(--surface-border) / <alpha-value>)',
        },
        ink: {
          primary: 'rgb(var(--ink-primary) / <alpha-value>)',
          secondary: 'rgb(var(--ink-secondary) / <alpha-value>)',
          tertiary: 'rgb(var(--ink-tertiary) / <alpha-value>)',
        },
      },
      fontFamily: {
        // Font hệ thống: máy Apple hiện font hệ thống của Apple, Windows/Android dùng Inter. Không nhúng SF Pro.
        sans: ['-apple-system', 'BlinkMacSystemFont', 'Inter', 'Segoe UI', 'Roboto', 'Helvetica Neue', 'Arial', 'sans-serif'],
        display: ['-apple-system', 'BlinkMacSystemFont', 'Inter', 'Segoe UI', 'Roboto', 'Helvetica Neue', 'Arial', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'JetBrains Mono', 'Menlo', 'Consolas', 'monospace'],
      },
      fontSize: {
        micro: ['11px', { lineHeight: '1.4', letterSpacing: '0.02em' }],
        'title-xl': ['40px', { lineHeight: '1.1', letterSpacing: '-0.025em', fontWeight: '700' }],
        'title-lg': ['32px', { lineHeight: '1.125', letterSpacing: '-0.02em', fontWeight: '700' }],
        'title-md': ['24px', { lineHeight: '1.17', letterSpacing: '-0.015em', fontWeight: '600' }],
      },
      transitionTimingFunction: {
        DEFAULT: 'cubic-bezier(0.28, 0.11, 0.32, 1)',
        apple: 'cubic-bezier(0.28, 0.11, 0.32, 1)',
      },
      spacing: {
        18: '4.5rem',
        22: '5.5rem',
        navRail: '56px',
        navPanel: '240px',
        topBar: '56px',
      },
      boxShadow: {
        // Kiểu Apple: gần như phẳng, bóng rất mềm và rộng.
        card: '0 0 0 1px rgb(0 0 0 / 0.03), 0 2px 6px rgb(0 0 0 / 0.04)',
        raised: '0 4px 24px rgb(0 0 0 / 0.08)',
        pop: '0 12px 40px rgb(0 0 0 / 0.14), 0 0 0 1px rgb(0 0 0 / 0.04)',
        modal: '0 30px 80px rgb(0 0 0 / 0.22)',
        glow: '0 0 0 4px rgb(0 113 227 / 0.18)',
        dropdown: '0 12px 40px rgb(0 0 0 / 0.14)',
        'inset-border': 'inset 0 0 0 1px rgb(0 0 0 / 0.06)',
        field: 'inset 0 0 0 1px rgb(0 0 0 / 0.14)',
        'field-dark': 'inset 0 0 0 1px rgb(255 255 255 / 0.14)',
        'field-hover': 'inset 0 0 0 1px rgb(0 0 0 / 0.3)',
      },
      backgroundImage: {
        // Gradient thương hiệu: xanh dương → xanh trời → chàm (nút chính, điểm nhấn)
        'gradient-brand': 'linear-gradient(120deg, #0071E3 0%, #2E9BFF 55%, #5E5CE6 100%)',
        // Bản đậm cho mảng nền lớn (panel phải trang login/register, banner)
        'gradient-brand-deep': 'linear-gradient(155deg, #0A5BD6 0%, #1E86F5 40%, #3F63DE 72%, #5B3FC4 100%)',
        'gradient-brand-soft': 'linear-gradient(135deg, #F0F7FF 0%, #DDEDFF 100%)',
        'gradient-silver': 'linear-gradient(180deg, #FFFFFF 0%, #F5F5F7 100%)',
        'gradient-mesh':
          'radial-gradient(at 20% 0%, rgba(0,113,227,0.10) 0px, transparent 50%), radial-gradient(at 90% 10%, rgba(41,151,255,0.08) 0px, transparent 50%)',
      },
      borderRadius: {
        sm: '8px',
        md: '10px',
        lg: 'var(--radius)',
        xl: '18px',
        '2xl': '22px',
        '3xl': '28px',
      },
      keyframes: {
        'accordion-down': {
          from: { height: '0' },
          to: { height: 'var(--radix-accordion-content-height)' },
        },
        'accordion-up': {
          from: { height: 'var(--radix-accordion-content-height)' },
          to: { height: '0' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
        'slide-up': {
          '0%': { opacity: '0', transform: 'translateY(8px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'scale-in': {
          '0%': { opacity: '0', transform: 'scale(0.96)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
        'conveyor-slide': {
          '0%': { transform: 'translateX(-100%)' },
          '100%': { transform: 'translateX(200%)' },
        },
        'box-bob': {
          '0%, 100%': { transform: 'translateY(0) rotate(-2deg)' },
          '50%': { transform: 'translateY(-3px) rotate(2deg)' },
        },
        'print-line': {
          '0%': { transform: 'translateY(-100%)', opacity: '0' },
          '10%, 90%': { opacity: '1' },
          '100%': { transform: 'translateY(100%)', opacity: '0' },
        },
        'ink-drop': {
          '0%': { transform: 'scale(0)', opacity: '0' },
          '50%': { opacity: '1' },
          '100%': { transform: 'scale(1.4)', opacity: '0' },
        },
      },
      animation: {
        'accordion-down': 'accordion-down 0.2s ease-out',
        'accordion-up': 'accordion-up 0.2s ease-out',
        shimmer: 'shimmer 1.6s ease-in-out infinite',
        'slide-up': 'slide-up 0.2s ease-out',
        'scale-in': 'scale-in 0.2s ease-out',
        'conveyor-slide': 'conveyor-slide 1.8s linear infinite',
        'box-bob': 'box-bob 1.2s ease-in-out infinite',
        'print-line': 'print-line 1.4s ease-in-out infinite',
        'ink-drop': 'ink-drop 1.6s ease-out infinite',
      },
      backdropBlur: {
        xs: '2px',
      },
      zIndex: {
        navRail: '40',
        topBar: '30',
        navPanel: '45',
        dropdown: '50',
        popover: '55',
        tooltip: '60',
        sidePanel: '70',
        modal: '80',
        palette: '90',
        toast: '100',
      },
    },
  },
  plugins: [
    tailwindcssAnimate,
    // eslint-disable-next-line func-names
    function ({ addUtilities, addBase }) {
      addBase({
        ':root': {
          '--surface-base': '245 245 247',
          '--surface-raised': '255 255 255',
          '--surface-subtle': '245 245 247',
          '--surface-overlay': '255 255 255',
          '--surface-border': '229 229 234',
          '--ink-primary': '29 29 31',
          '--ink-secondary': '110 110 115',
          '--ink-tertiary': '134 134 139',
        },
        '.dark': {
          '--surface-base': '0 0 0',
          '--surface-raised': '28 28 30',
          '--surface-subtle': '44 44 46',
          '--surface-overlay': '44 44 46',
          '--surface-border': '56 56 58',
          '--ink-primary': '245 245 247',
          '--ink-secondary': '161 161 166',
          '--ink-tertiary': '110 110 115',
        },
      });
      addUtilities(
        {
          '.bg-transparent-image': {
            background:
              'url(https://d1ud88wu9m1k4s.cloudfront.net/pod/pro/assets/img/trasnparent-pattern.png) 50% / 10%',
          },
          // "glass" giờ là kính mờ kiểu thanh điều hướng apple.com: nền gần trắng, mờ mạnh, không viền sáng.
          '.glass': {
            'background-color': 'rgb(255 255 255 / 0.72)',
            'backdrop-filter': 'saturate(180%) blur(20px)',
            '-webkit-backdrop-filter': 'saturate(180%) blur(20px)',
          },
          '.dark .glass': {
            'background-color': 'rgb(28 28 30 / 0.72)',
          },
          '.glass-strong': {
            'background-color': 'rgb(251 251 253 / 0.8)',
            'backdrop-filter': 'saturate(180%) blur(20px)',
            '-webkit-backdrop-filter': 'saturate(180%) blur(20px)',
          },
          '.dark .glass-strong': {
            'background-color': 'rgb(22 22 23 / 0.8)',
          },
          '.glass-soft': {
            'background-color': 'rgb(255 255 255 / 0.6)',
            'backdrop-filter': 'saturate(180%) blur(14px)',
            '-webkit-backdrop-filter': 'saturate(180%) blur(14px)',
          },
          '.dark .glass-soft': {
            'background-color': 'rgb(44 44 46 / 0.6)',
          },
          '.glass-sheen::before': {
            content: 'none',
          },
        },
        ['responsive', 'hover'],
      );
    },
  ],
  corePlugins: {
    preflight: false,
  },
};
