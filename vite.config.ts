import { fileURLToPath, URL } from "node:url";

import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Port réservé au projet : le serveur de dev et le preview l'utilisent tel quel.
// 5188 est choisi hors des ports XAMPP (80, 8080, 8443…) et hors des plages
// déjà écoutées sur cette machine — ne pas le partager avec un autre projet.
const DEV_PORT = 5188;

// Pas de plugin Nitro : la production est un SPA statique servi par Apache
// (`.htaccess` → `/_shell.html`) et les données privées viennent de l'API PHP.
// Le pré-rendu de la coquille importe la sortie SSR de Vite (`dist/server/server.js`) ;
// Nitro la déplace dans `.output/server` et casse donc le pré-rendu de TanStack Start.
export default defineConfig({
  server: {
    host: "127.0.0.1",
    port: DEV_PORT,
    strictPort: true,
    // Autorise le tunnel ngrok utilisé pour les previews partagées (dev uniquement).
    allowedHosts: [".ngrok-free.dev", ".ngrok-free.app"],
    proxy: {
      // PHP API stays on its own port; the browser uses the Vite origin for cookies.
      "/api": { target: "http://127.0.0.1:8189", changeOrigin: false },
    },
  },
  preview: {
    host: "127.0.0.1",
    port: DEV_PORT,
    strictPort: true,
  },
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
    tsconfigPaths: true,
    dedupe: [
      "react",
      "react-dom",
      "react/jsx-runtime",
      "react/jsx-dev-runtime",
      "@tanstack/react-query",
      "@tanstack/query-core",
    ],
  },
  optimizeDeps: {
    include: [
      "react",
      "react-dom",
      "react-dom/client",
      "react/jsx-runtime",
      "react/jsx-dev-runtime",
    ],
  },
  plugins: [
    tailwindcss(),
    tanstackStart({
      // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
      server: { entry: "server" },
      // Shared hosting serves the client shell; private data comes from the PHP API.
      spa: { enabled: true },
    }),
    viteReact(),
  ],
});
