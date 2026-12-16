import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";

export default defineConfig({
  root: process.cwd(),
  plugins: [react()],
  resolve: {
    alias: [
      { find: "@/hooks", replacement: path.resolve("tools/notes-preview/preview-data.tsx") },
      { find: "@", replacement: path.resolve("src") },
    ],
  },
  server: { host: "127.0.0.1", port: 5179, strictPort: true },
});
