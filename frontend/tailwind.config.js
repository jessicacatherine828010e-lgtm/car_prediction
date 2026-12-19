/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#060912",
        navy: { 900: "#0a1022", 800: "#0e1730", 700: "#15213f", 600: "#1f2f55" },
        charcoal: "#161b26",
        electric: "#2f7bff",
        cyan2: "#22d3ee",
        amber2: "#f5b942",
      },
      fontFamily: {
        display: ["Sora", "ui-sans-serif", "system-ui", "sans-serif"],
        sans: ["Figtree", "ui-sans-serif", "system-ui", "sans-serif"],
      },
      boxShadow: { glow: "0 0 40px -8px rgba(47,123,255,.55)", cyan: "0 0 36px -10px rgba(34,211,238,.6)" },
    },
  },
  plugins: [],
};
