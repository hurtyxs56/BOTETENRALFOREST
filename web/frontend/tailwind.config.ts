import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        forest: {
          bg: "#060907",
          card: "#0e1511",
          accent: "#3f8f55",
          moss: "#8aae94",
          gold: "#c9a227",
          text: "#e8f3eb",
          border: "#1c2c22",
          muted: "#6f8776",
          deep: "#040605",
          mist: "#14301c"
        }
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        serif: ["var(--font-serif)", "Georgia", "serif"]
      },
      boxShadow: {
        card: "0 1px 0 rgba(120, 170, 130, 0.06), 0 18px 40px rgba(0, 0, 0, 0.38)",
        glow: "0 0 0 1px rgba(63, 143, 85, 0.25), 0 10px 40px rgba(63, 143, 85, 0.18)",
        gold: "0 0 0 1px rgba(201, 162, 39, 0.28), 0 10px 32px rgba(201, 162, 39, 0.12)"
      },
      backgroundImage: {
        "forest-radial":
          "radial-gradient(1200px 600px at 12% -8%, rgba(63, 143, 85, 0.16), transparent 58%), radial-gradient(900px 480px at 100% 0%, rgba(201, 162, 39, 0.07), transparent 52%)"
      },
      keyframes: {
        pulseDot: {
          "0%, 100%": { opacity: "1", transform: "scale(1)" },
          "50%": { opacity: "0.45", transform: "scale(0.7)" }
        },
        mist: {
          "0%, 100%": { opacity: "0.5", transform: "translateX(0)" },
          "50%": { opacity: "0.8", transform: "translateX(2%)" }
        },
        firefly: {
          "0%, 100%": { opacity: "0.15", transform: "translate3d(0, 0, 0)" },
          "50%": { opacity: "0.9", transform: "translate3d(12px, -18px, 0)" }
        }
      },
      animation: {
        pulseDot: "pulseDot 1.8s ease-in-out infinite",
        mist: "mist 18s ease-in-out infinite",
        firefly: "firefly 7s ease-in-out infinite"
      }
    }
  },
  plugins: []
};

export default config;
