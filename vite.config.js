import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const repoName = 'codex-tic-tac-toe';

export default defineConfig({
  base: process.env.GITHUB_PAGES ? `/${repoName}/` : '/',
  plugins: [react()],
});
