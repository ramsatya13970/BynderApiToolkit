import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          react: ["react", "react-dom", "react-router-dom"],
          charts: ["recharts"],
          query: ["@tanstack/react-query"]
        }
      }
    }
  },
  server: {
    proxy: { "/api": "http://backend:3001", "/health": "http://backend:3001", "/ready": "http://backend:3001" }
  }
});
