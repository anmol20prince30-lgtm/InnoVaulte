/** Same settings the CDN version used (dark mode by class, Plus Jakarta Sans). */
module.exports = {
  darkMode: 'class',
  // Tailwind scans these files for class names. All of InnoVault's JavaScript is inside index.html.
  // If you ever move JS into separate files, add them here (e.g. './js/**/*.js').
  content: ['./index.html', './config.js'],
  theme: { extend: { fontFamily: { sans: ['Plus Jakarta Sans', 'sans-serif'] } } },
  plugins: []
};
