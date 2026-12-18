import { createRequire } from 'node:module';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const require = createRequire(import.meta.url);
let charts = './Charts.jsx';
try {
    require.resolve('recharts');
} catch {
    charts = './OfflineCharts.jsx';
}

export default defineConfig({
    resolve: { alias: { 'peopleflow-charts': new URL('./src/' + charts, import.meta.url).pathname } },
    plugins: [react()],
    server: {
        host: '127.0.0.1',
        port: 5173,
        strictPort: true,
        proxy: {
            '/api': {
                target: process.env.API_PROXY_TARGET ?? 'http://127.0.0.1:5000',
                changeOrigin: true,
            },
        },
    },
});
