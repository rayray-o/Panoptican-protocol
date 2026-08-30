import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        mono: ["'JetBrains Mono'", "'Courier New'", "monospace"],
        serif: ["'Noto Serif JP'", "serif"],
      },
      colors: {
        void: "#000000",
        bone: "#f5f5f0",
        ash: "#8a8a85",
      },
      keyframes: {
        flicker: {
          "0%, 100%": { opacity: "1" },
          "8%": { opacity: "0.82" },
          "9%": { opacity: "1" },
          "10%": { opacity: "0.4" },
          "11%": { opacity: "1" },
          "50%": { opacity: "0.96" },
          "51%": { opacity: "1" },
        },
        scanline: {
          "0%": { transform: "translateY(-100%)" },
          "100%": { transform: "translateY(100%)" },
        },
        melt: {
          "0%": { filter: "blur(0px) contrast(1)", transform: "scaleY(1)" },
          "100%": { filter: "blur(6px) contrast(1.4)", transform: "scaleY(1.4) translateY(20%)" },
        },
        "text-in": {
          "0%": { opacity: "0", transform: "translateY(8px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        breathe: {
          "0%, 100%": { transform: "scale(1)", opacity: "0.9" },
          "50%": { transform: "scale(1.03)", opacity: "1" },
        },
      },
      animation: {
        flicker: "flicker 4s infinite",
        scanline: "scanline 8s linear infinite",
        melt: "melt 3s ease-in forwards",
        "text-in": "text-in 0.6s ease-out forwards",
        breathe: "breathe 6s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};
export default config;
