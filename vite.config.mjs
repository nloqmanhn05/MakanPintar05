// Vite is used as a dev server and static builder only. The app code is plain
// <script> files that share data through `window`, so Vite cannot bundle them.
// The build keeps those script tags as they are and copies js/ next to the pages.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const projectRoot = path.dirname(fileURLToPath(import.meta.url));
const srcRoot = path.resolve(projectRoot, 'src');

// Every .html file in src/ is a page of the app.
const pages = Object.fromEntries(
  fs.readdirSync(srcRoot)
    .filter((f) => f.endsWith('.html'))
    .map((f) => [path.basename(f, '.html'), path.resolve(srcRoot, f)])
);

function copyPlainScripts() {
  let outDir = path.resolve(projectRoot, 'dist');
  return {
    name: 'copy-plain-scripts',
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      fs.cpSync(path.join(srcRoot, 'js'), path.join(outDir, 'js'), { recursive: true });
    }
  };
}

export default defineConfig({
  root: srcRoot,
  // Relative asset paths, so the build works under a sub-path such as
  // https://<user>.github.io/FindMeal-/ (GitHub Pages) as well as at a domain root.
  base: './',
  plugins: [copyPlainScripts()],
  server: {
    port: 5173,
    open: '/index.html'
  },
  preview: {
    port: 4173
  },
  build: {
    outDir: path.resolve(projectRoot, 'dist'),
    emptyOutDir: true,
    rollupOptions: { input: pages }
  }
});
