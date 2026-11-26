/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      colors: {
        campus: {
          ink: "#10131d",
          lime: "#a9dc3f",
          paper: "#f7f8f5",
        },
      },
    },
  },
  plugins: [],
};
