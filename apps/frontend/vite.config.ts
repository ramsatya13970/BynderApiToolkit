import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, "../../", "");
  const backendUrl = env.VITE_BACKEND_URL || "http://localhost:3001";

  return {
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
      proxy: { "/api": backendUrl, "/health": backendUrl, "/ready": backendUrl }
    }
  };
});
