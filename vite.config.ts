import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
// Chemins relatifs : le site fonctionne sous /atelier-de-croquis/ comme à la racine.
export default defineConfig({ base: './', plugins: [react()], worker: { format: 'es' }, build: { target: 'es2022', chunkSizeWarningLimit: 900 }, test: { include: ['tests/unit/**/*.test.ts'] } } as any);
