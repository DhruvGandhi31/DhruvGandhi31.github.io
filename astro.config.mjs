import { existsSync } from 'node:fs';
import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://dhruvgandhi31.github.io',
  trailingSlash: 'always',
  vite: {
    // The résumé link only shows if the file is there. See src/data/site.ts.
    define: { 'import.meta.env.HAS_RESUME': existsSync(new URL('./public/Dhruv_Gandhi_resume.pdf', import.meta.url)) },
  },
});
