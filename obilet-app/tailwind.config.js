/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        obs: {
          red: '#d23b38',
          redDeep: '#b8302d',
          green: '#1f9b78',
          ink: '#2c2c2c',
          body: '#5d686e',
          line: '#e4e7ee',
          surface: '#f6f7f8',
        },
        accent: {
          soft: '#E0605F',
          softHover: '#D14E4D',
          softActive: '#BC4342',
          tint: '#FDEDEC',
          border: '#F3C9C8',
        },
      },
      fontFamily: {
        sans: ['Roboto', 'Arial', 'sans-serif', 'system-ui'],
      },
    },
  },
  plugins: [],
};
