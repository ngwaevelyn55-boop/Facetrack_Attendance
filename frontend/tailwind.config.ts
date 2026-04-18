import type { Config } from "tailwindcss";

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        border:      "hsl(214.3 31.8% 91.4%)",
        ring:        "hsl(221 83% 53%)",
        background:  "hsl(210 40% 98%)",
        foreground:  "hsl(222.2 84% 4.9%)",
        primary: {
          DEFAULT:    "hsl(221 83% 53%)",
          foreground: "#ffffff",
          50:  "#eff6ff",
          100: "#dbeafe",
          200: "#bfdbfe",
          300: "#93c5fd",
          400: "#60a5fa",
          500: "#3b82f6",
          600: "#2563eb",
          700: "#1d4ed8",
          800: "#1e40af",
          900: "#1e3a8a",
        },
        secondary: {
          DEFAULT:    "hsl(210 40% 96.1%)",
          foreground: "hsl(222.2 47.4% 11.2%)",
        },
        muted: {
          DEFAULT:    "hsl(210 40% 96.1%)",
          foreground: "hsl(215.4 16.3% 46.9%)",
        },
        destructive: {
          DEFAULT:    "hsl(0 84.2% 60.2%)",
          foreground: "#ffffff",
        },
        card: {
          DEFAULT:    "#ffffff",
          foreground: "hsl(222.2 84% 4.9%)",
        },
        sidebar: {
          DEFAULT:    "hsl(220 23% 95%)",
          primary:    "hsl(221 83% 53%)",
          accent:     "hsl(220 14% 90%)",
        },
      },
      fontFamily: {
        sans: ["Inter", "sans-serif"],
        mono: ["JetBrains Mono", "monospace"],
      },
      borderRadius: {
        sm:   "0.375rem",
        DEFAULT: "0.5rem",
        md:   "0.5rem",
        lg:   "0.625rem",
        xl:   "0.75rem",
        "2xl": "1rem",
        "3xl": "1.5rem",
      },
      boxShadow: {
        "card":       "0 1px 3px rgba(0,0,0,0.06), 0 1px 2px rgba(0,0,0,0.04)",
        "card-md":    "0 4px 16px rgba(0,0,0,0.08)",
        "card-lg":    "0 8px 32px rgba(0,0,0,0.12)",
        "blue-glow":  "0 8px 24px rgba(37,99,235,0.30)",
        "purple-glow":"0 8px 24px rgba(124,58,237,0.25)",
        "pink-glow":  "0 8px 24px rgba(236,72,153,0.25)",
      },
      backgroundImage: {
        // Sidebar gradients
        "sidebar-admin":   "linear-gradient(135deg, #312e81 0%, #4c1d95 50%, #581c87 100%)",
        "sidebar-student": "linear-gradient(135deg, #312e81 0%, #6b21a8 50%, #9d174d 100%)",
        // Welcome / hero banners
        "hero-gradient":   "linear-gradient(135deg, #4f46e5 0%, #7c3aed 50%, #db2777 100%)",
        // Page background
        "page-bg":         "linear-gradient(135deg, #f8fafc 0%, #eff6ff 50%, #eef2ff 100%)",
        // Header title
        "title-gradient":  "linear-gradient(90deg, #4f46e5, #7c3aed, #db2777)",
      },
      animation: {
        "fade-in":     "fadeIn 0.2s ease-out",
        "slide-up":    "slideUp 0.3s ease-out",
        "pulse-soft":  "pulseSoft 2s ease-in-out infinite",
        "spin-slow":   "spin 2s linear infinite",
      },
      keyframes: {
        fadeIn:     { from: { opacity: "0" },                              to: { opacity: "1" } },
        slideUp:    { from: { opacity: "0", transform: "translateY(12px)" }, to: { opacity: "1", transform: "translateY(0)" } },
        pulseSoft:  { "0%,100%": { opacity: "1" },                         "50%": { opacity: "0.6" } },
      },
    },
  },
  plugins: [],
} satisfies Config;
