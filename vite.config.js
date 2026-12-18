import { copyFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { defineConfig } from "vite";
import { lessonPages } from "./scripts/pages.js";
import react from "@vitejs/plugin-react";

const require = createRequire(import.meta.url);
const version = require("pyodide/package.json").version;
// Keep the runtime next to the app, including on GitHub Pages project paths.
const directory = `pyodide-${version}`;
mkdirSync(`public/${directory}`, { recursive: true });
for (const file of ["pyodide.mjs", "pyodide.asm.js", "pyodide.asm.wasm", "python_stdlib.zip", "pyodide-lock.json"]) {
  copyFileSync(require.resolve(`pyodide/${file}`), `public/${directory}/${file}`);
}

export default defineConfig({
  base: "./",
  define: { __PYODIDE_DIR__: JSON.stringify(directory) },
  plugins: [react(), lessonPages()]
});
