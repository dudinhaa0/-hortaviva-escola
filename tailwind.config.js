/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: { extend: { colors: { leaf: { 50:'#f1f7ee',100:'#e0edda',500:'#4f8a5b',600:'#39734a',700:'#286044' } } } },
  plugins: []
}