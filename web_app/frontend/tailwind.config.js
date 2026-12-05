/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        espresso: {
          950: "#1A0E08",
          900: "#2A1810",
          800: "#4A291A",
          700: "#6D3B07", // image swatch 4
          600: "#824609",
        },
        terracotta: {
          50: "#FDF8F3",
          100: "#FAEFE4",
          200: "#F5DCC4",
          400: "#DE904A",
          500: "#D47E30", // image swatch 2
          600: "#BC6B22",
          700: "#9E5415",
        },
        chestnut: {
          50: "#F9F7F5",
          100: "#F1EBE6",
          200: "#DFD2C7",
          300: "#C6B2A2",
          400: "#8E694D",
          500: "#6F4E37", // image swatch 1
          600: "#5B3F2C",
        },
        beige: {
          50: "#FCFAF6",
          100: "#F8F6F0",
          200: "#F5F5DC", // image swatch 3
          300: "#EBE8CC",
        },
        paper: {
          canvas: "#F8F6F1",
          card: "#FFFFFF",
          muted: "#F2ECE3",
          border: "#E4DCD3",
          borderStrong: "#CEBFB2",
        },
        darkpaper: {
          canvas: "#14100E",
          card: "#1E1815",
          muted: "#28201C",
          border: "#362B25",
          borderStrong: "#4D3D34",
          text: "#F5EFE6",
          subtext: "#D4C3B4",
          dim: "#A38E7D",
        },
      },
      fontFamily: {
        sans: [
          "Pretendard",
          "-apple-system",
          "BlinkMacSystemFont",
          "system-ui",
          "Roboto",
          "sans-serif",
        ],
      },
    },
  },
  plugins: [],
};
