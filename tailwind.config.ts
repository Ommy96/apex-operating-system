import type { Config } from "tailwindcss";

export default {
	darkMode: ["class"],
	content: [
		"./pages/**/*.{ts,tsx}",
		"./components/**/*.{ts,tsx}",
		"./app/**/*.{ts,tsx}",
		"./src/**/*.{ts,tsx}",
	],
	prefix: "",
	theme: {
		container: {
			center: true,
			padding: '1.5rem',
			screens: {
				'2xl': '1440px'
			}
		},
		extend: {
			zIndex: { base: "var(--z-base)", sticky: "var(--z-sticky)", sidebar: "var(--z-sidebar)", dropdown: "var(--z-dropdown)", overlay: "var(--z-overlay)", modal: "var(--z-modal)", toast: "var(--z-toast)" },
			fontFamily: {
				sans: ['DM Sans', 'system-ui', 'sans-serif'],
				mono: ['DM Mono', 'monospace'],
				display: ['DM Sans', 'sans-serif'],
			},
			colors: {
				donor: {
					heading: 'hsl(var(--donor-heading))',
					secondary: 'hsl(var(--donor-secondary))',
					link: 'hsl(var(--donor-link))',
					warm: 'hsl(var(--donor-warm))',
					inset: 'hsl(var(--donor-inset))',
					gap: 'hsl(var(--donor-gap))',
					positive: 'hsl(var(--donor-positive))',
				},
				scrim: 'hsl(var(--scrim) / <alpha-value>)',
				border: 'hsl(var(--border))',
				input: 'hsl(var(--input))',
				ring: 'hsl(var(--ring))',
				background: 'hsl(var(--background))',
				foreground: 'hsl(var(--foreground))',
				primary: {
					DEFAULT: 'hsl(var(--primary))',
					foreground: 'hsl(var(--primary-foreground))',
					light: 'hsl(var(--primary-light))',
					dark: 'hsl(var(--primary-dark))'
				},
				secondary: {
					DEFAULT: 'hsl(var(--secondary))',
					foreground: 'hsl(var(--secondary-foreground))',
					light: 'hsl(var(--secondary-light))',
					dark: 'hsl(var(--secondary-dark))'
				},
				accent: {
					DEFAULT: 'hsl(var(--accent))',
					foreground: 'hsl(var(--accent-foreground))',
					light: 'hsl(var(--accent-light))',
					dark: 'hsl(var(--accent-dark))'
				},
				success: {
					DEFAULT: 'hsl(var(--success))',
					foreground: 'hsl(var(--success-foreground))'
				},
				warning: {
					DEFAULT: 'hsl(var(--warning))',
					foreground: 'hsl(var(--warning-foreground))'
				},
				info: {
					DEFAULT: 'hsl(var(--info))',
					foreground: 'hsl(var(--info-foreground))'
				},
				destructive: {
					DEFAULT: 'hsl(var(--destructive))',
					foreground: 'hsl(var(--destructive-foreground))'
				},
				muted: {
					DEFAULT: 'hsl(var(--muted))',
					foreground: 'hsl(var(--muted-foreground))'
				},
				popover: {
					DEFAULT: 'hsl(var(--popover))',
					foreground: 'hsl(var(--popover-foreground))'
				},
				card: {
					DEFAULT: 'hsl(var(--card))',
					foreground: 'hsl(var(--card-foreground))'
				},
				sidebar: {
					DEFAULT: 'hsl(var(--sidebar-background))',
					foreground: 'hsl(var(--sidebar-foreground))',
					primary: 'hsl(var(--sidebar-primary))',
					'primary-foreground': 'hsl(var(--sidebar-primary-foreground))',
					accent: 'hsl(var(--sidebar-accent))',
					'accent-foreground': 'hsl(var(--sidebar-accent-foreground))',
					border: 'hsl(var(--sidebar-border))',
					ring: 'hsl(var(--sidebar-ring))',
					muted: 'hsl(var(--sidebar-muted))'
				},
				brand: {
					ink: 'var(--brand-ink)',
					ink2: 'var(--brand-ink-2)',
					ink3: 'var(--brand-ink-3)',
					canvas: 'var(--brand-canvas)',
					surface: 'var(--brand-surface)',
					surface2: 'var(--brand-surface-2)',
					border: 'var(--brand-border)',
					border2: 'var(--brand-border-2)',
				},
			},
			borderRadius: {
				'3xl': '1.5rem',
				'2xl': '1rem',
				xl: '0.75rem',
				lg: 'var(--radius)',
				md: 'calc(var(--radius) - 2px)',
				sm: 'calc(var(--radius) - 4px)'
			},
			spacing: {
				'18': '4.5rem',
				'88': '22rem',
				'128': '32rem'
			},
			keyframes: {
				'tab-enter': {
					from: { opacity: '0', transform: 'translateY(5px)' },
					to: { opacity: '1', transform: 'translateY(0)' }
				},
				'accordion-down': {
					from: { height: '0' },
					to: { height: 'var(--radix-accordion-content-height)' }
				},
				'accordion-up': {
					from: { height: 'var(--radix-accordion-content-height)' },
					to: { height: '0' }
				},
				'fade-in': {
					'0%': { opacity: '0', transform: 'translateY(6px)' },
					'100%': { opacity: '1', transform: 'translateY(0)' }
				},
				'fade-out': {
					'0%': { opacity: '1', transform: 'translateY(0)' },
					'100%': { opacity: '0', transform: 'translateY(6px)' }
				},
				'slide-in': {
					'0%': { transform: 'translateX(-6px)', opacity: '0' },
					'100%': { transform: 'translateX(0)', opacity: '1' }
				},
				'slide-in-right': {
					'0%': { transform: 'translateX(100%)' },
					'100%': { transform: 'translateX(0)' }
				},
				'slide-out-right': {
					'0%': { transform: 'translateX(0)' },
					'100%': { transform: 'translateX(100%)' }
				},
				'scale-in': {
					'0%': { transform: 'scale(0.97)', opacity: '0' },
					'100%': { transform: 'scale(1)', opacity: '1' }
				},
				'pulse-soft': {
					'0%, 100%': { opacity: '1' },
					'50%': { opacity: '0.7' }
				}
			},
			animation: {
				'tab-enter': 'tab-enter 240ms cubic-bezier(0.16, 1, 0.3, 1)',
				'accordion-down': 'accordion-down 0.2s ease-out',
				'accordion-up': 'accordion-up 0.2s ease-out',
				'fade-in': 'fade-in 0.2s ease-out',
				'fade-out': 'fade-out 0.2s ease-out',
				'slide-in': 'slide-in 0.2s ease-out',
				'slide-in-right': 'slide-in-right 0.3s ease-out',
				'slide-out-right': 'slide-out-right 0.3s ease-out',
				'scale-in': 'scale-in 0.2s ease-out',
				'pulse-soft': 'pulse-soft 2s ease-in-out infinite'
			},
			backgroundImage: {
				'gradient-primary': 'var(--gradient-primary)',
				'gradient-secondary': 'var(--gradient-secondary)',
				'gradient-hero': 'var(--gradient-hero)',
				'gradient-card': 'var(--gradient-card)',
				'gradient-accent': 'var(--gradient-accent)',
				'gradient-workspace': 'var(--gradient-workspace)',
				'gradient-success': 'var(--gradient-success)',
				'gradient-warning': 'var(--gradient-warning)',
				'gradient-info': 'var(--gradient-info)',
				'gradient-danger': 'var(--gradient-danger)',
				'gradient-card-navy': 'var(--gradient-card-navy)',
				'gradient-card-blue': 'var(--gradient-card-blue)',
				'gradient-card-sky': 'var(--gradient-card-sky)',
				'gradient-card-purple': 'var(--gradient-card-purple)',
				'gradient-card-amber': 'var(--gradient-card-amber)',
				'gradient-card-rose': 'var(--gradient-card-rose)'
			},
			borderColor: {
				'card-navy': 'var(--border-card-navy)',
				'card-blue': 'var(--border-card-blue)',
				'card-sky': 'var(--border-card-sky)',
				'card-purple': 'var(--border-card-purple)',
				'card-amber': 'var(--border-card-amber)',
				'card-rose': 'var(--border-card-rose)'
			},
			boxShadow: {
				'xs': 'var(--shadow-xs)',
				'soft': 'var(--shadow-soft)',
				'medium': 'var(--shadow-medium)',
				'strong': 'var(--shadow-strong)',
				'elevation-1': 'var(--shadow-elevation-1)',
				'elevation-2': 'var(--shadow-elevation-2)',
				'elevation-3': 'var(--shadow-elevation-3)',
				'glow': 'var(--shadow-glow)'
			},
			fontSize: {
				'2xs': ['0.625rem', { lineHeight: '0.875rem' }]
			}
		}
	},
	plugins: [require("tailwindcss-animate")],
} satisfies Config;
