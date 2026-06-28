/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        primary: {
          50:  "#fdf8f0",
          100: "#faefd9",
          200: "#f4dab2",
          300: "#ecc082",
          400: "#e29f51",
          500: "#d4842e",
          600: "#b86923",
          700: "#96511e",
          800: "#7a421f",
          900: "#64371d",
          950: "#371b0d",
        },
        gold: {
          400: "#FFD700",
          500: "#DAA520",
          600: "#B8860B",
        },
      },
      fontFamily: {
        sans:    ["var(--font-inter)", "system-ui", "sans-serif"],
        heading: ["var(--font-playfair)", "serif"],
      },
      animation: {
        "fade-in":       "fadeIn 0.5s ease-in-out",
        "slide-up":      "slideUp 0.6s ease-out",
        "slide-in-right":"slideInRight 0.5s ease-out",
        "float":         "float 3s ease-in-out infinite",
      },
      keyframes: {
        fadeIn:       { "0%": { opacity: "0" },                                    "100%": { opacity: "1" } },
        slideUp:      { "0%": { opacity: "0", transform: "translateY(30px)" },     "100%": { opacity: "1", transform: "translateY(0)" } },
        slideInRight: { "0%": { opacity: "0", transform: "translateX(30px)" },     "100%": { opacity: "1", transform: "translateX(0)" } },
        float:        { "0%, 100%": { transform: "translateY(0)" },                "50%":  { transform: "translateY(-10px)" } },
      },
    },
  },
  plugins: [require("@tailwindcss/typography")],
};
