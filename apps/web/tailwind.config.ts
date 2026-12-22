import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        clinical: {
          mint: "#B8FFE4",
          "mint-soft": "#A7F3D0",
          cyan: "#ECFEFF",
          teal: "#14B8A6",
          "teal-hover": "#0D9488",
          deep: "#0F4C5C",
          charcoal: "#1F2937",
          muted: "#4B5563",
        },
        risk: {
          low: "#10B981",
          "low-bg": "#ECFDF5",
          medium: "#F59E0B",
          "medium-bg": "#FFFBEB",
          high: "#EF4444",
          "high-bg": "#FEF2F2",
        },
      },
      fontFamily: {
        display: ["var(--font-plus-jakarta)", "Plus Jakarta Sans", "sans-serif"],
        sans: ["var(--font-inter)", "Inter", "sans-serif"],
      },
      borderRadius: {
        capsule: "2rem",
      },
      boxShadow: {
        capsule: "0 20px 60px -15px rgba(15, 76, 92, 0.08)",
        "capsule-soft": "0 12px 32px -12px rgba(15, 76, 92, 0.12)",
        "teal-glow": "0 10px 25px -5px rgba(20, 184, 166, 0.35)",
      },
      animation: {
        float: "float 5s ease-in-out infinite",
        "float-delayed": "float 6s ease-in-out 1.5s infinite",
        "pulse-slow": "pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite",
      },
      keyframes: {
        float: {
          "0%, 100%": { transform: "translateY(0px)" },
          "50%": { transform: "translateY(-8px)" },
        },
      },
    },
  },
  plugins: [],
};

export default config;
