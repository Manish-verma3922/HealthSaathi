import process from "node:process";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { seoFiles } from "./build/seoFiles.js";

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // process.env holds Vercel's own variables (e.g. VERCEL_PROJECT_PRODUCTION_URL).
  const env = { ...process.env, ...loadEnv(mode, process.cwd(), "") };
  return {
    plugins: [react(), tailwindcss(), seoFiles(env)],
  };
});
