import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // Vermelho institucional extraído de public/logo-cptm.png (#FF0000)
        // e cinza neutro da marca (#4A4A4A)
        primary: {
          DEFAULT: "#FF0000",
          50: "#FFF1F1",
          100: "#FFE1E1",
          200: "#FFC7C7",
          300: "#FFA0A0",
          400: "#FF5C5C",
          500: "#FF0000",
          600: "#E00000",
          700: "#B80000",
          800: "#940000",
          900: "#780606",
        },
        cptm: {
          red: "#FF0000",
          "red-dark": "#CC0000",
          gray: "#4A4A4A",
          "gray-light": "#F7F7F7",
          "gray-border": "#E5E5E5",
        },
      },
    },
  },
  plugins: [],
};
export default config;
