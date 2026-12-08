import preset from '@efe/config/tailwind';
import type { Config } from 'tailwindcss';

export default {
  presets: [preset],
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      // Por alto de pantalla: las de acceso (login/registro) tienen que entrar sin scroll.
      screens: {
        alto: { raw: '(min-height: 860px)' },
        bajo: { raw: '(max-height: 760px)' },
        minimo: { raw: '(max-height: 620px)' },
      },
    },
  },
} satisfies Config;
