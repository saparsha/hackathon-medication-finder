import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/ui/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: "#1C7ED6",
          dark: "#1864AB",
          light: "#4DABF7",
        },
        risk: {
          low: "#2B8A3E",
          medium: "#E67700",
          high: "#D9480F",
        },
      },
    },
  },
  plugins: [],
};

export default config;
