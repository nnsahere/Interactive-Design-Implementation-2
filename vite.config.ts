import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "node:path";

// Vite config — https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    host: "0.0.0.0",
    port: 8443,
    proxy: {
      // Backend Wikiwave (folder server/): login, pengajuan, admin
      "/api": {
        target: "http://localhost:4000",
        changeOrigin: true,
      },
      // WebAPI TLS Agritech (payment gateway simulasi)
      "/webapi": {
        target: "https://tlsagritech.cloud",
        changeOrigin: true,
        secure: true,
      },
    },
  },
  preview: {
    host: "0.0.0.0",
    port: 8443,
  },
});
