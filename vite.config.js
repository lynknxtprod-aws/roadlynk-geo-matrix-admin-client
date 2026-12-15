import { fileURLToPath, URL } from "node:url";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const apiTarget = (
    env.API_PROXY_TARGET ||
    env.VITE_API_BASE_URL ||
    "http://localhost:3000"
  ).replace(/\/$/, "");

  return {
    plugins: [react()],
    resolve: {
      alias: {
        "@": fileURLToPath(new URL("./src", import.meta.url)),
      },
    },
    server: {
      port: 5001,
      proxy: {
        // Keeps the backend origin out of browser code during local development.
        "/api": {
          target: apiTarget,
          changeOrigin: true,
        },
        // Uploaded photos, in case the server returns them as "/uploads/…" paths.
        "/uploads": {
          target: apiTarget,
          changeOrigin: true,
        },
        "/socket.io": {
          target: apiTarget,
          changeOrigin: true,
          ws: true,
        },
      },
    },
  };
});
