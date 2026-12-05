// Token exam: palette lives in the Tailwind config (purple brand with shades, pink second colour, status colours)
export default {
  darkMode: 'class',
  theme: { extend: { colors: {
    primary: { DEFAULT: '#7c3aed', 600: '#6d28d9' },
    secondary: '#db2777',
    danger: '#dc2626',
    success: { DEFAULT: '#059669' },
    ink: '#0f172a',
  } } },
};
