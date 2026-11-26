import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// En développement, toutes les requêtes passent par l'API Gateway (plateforme simulée, port 5000).
const GATEWAY = process.env.GATEWAY_URL || 'http://localhost:5000';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/auth': GATEWAY,
      // Expression régulière : /gare/… est l'API, mais /gares est une page de l'application
      '^/gare/': { target: GATEWAY, ws: true },
      '/serviceflotte/ws': { target: GATEWAY.replace(/^http/, 'ws'), ws: true },
    },
  },
});
