import { defineConfig } from 'vite';

// On GitHub Actions, GITHUB_REPOSITORY is "your-username/repo-name" —
// GitHub Pages project sites serve from https://your-username.github.io/repo-name/,
// so the base path has to match the repo name exactly, or every asset 404s.
// Locally (npm run dev / npm run build without CI), base stays '/'.
export default defineConfig({
  base: process.env.GITHUB_ACTIONS
    ? `/${process.env.GITHUB_REPOSITORY.split('/')[1]}/`
    : '/',
});
