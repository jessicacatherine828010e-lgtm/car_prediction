import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// In development the React app runs on :5173 and proxies /api to Flask on :5000.
export default defineConfig({
  plugins: [react()],
  test: { environment: "jsdom", setupFiles: ["./src/test/setup.js"], globals: true, testTimeout: 30000 },
  server: { port: 5173, proxy: { "/api": "http://127.0.0.1:5000" } },
});
