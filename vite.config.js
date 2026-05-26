import { defineConfig } from 'vite';
import laravel from 'laravel-vite-plugin';
import vue from '@vitejs/plugin-vue';

// Frontend lives on E:\kanban-board-frontend, Laravel lives in
// C:\wamp64\www\kanban-board-backend. Vite writes its manifest / hot file
// / SSR bundle into the backend so Laravel's @vite() and Inertia SSR
// runtime keep working unchanged. Override with KANBAN_BACKEND_PATH if
// the backend lives somewhere else on this machine.
const backendPath =
    process.env.KANBAN_BACKEND_PATH || 'C:/wamp64/www/kanban-board-backend';

export default defineConfig({
    plugins: [
        laravel({
            input: 'resources/js/app.js',
            ssr: 'resources/js/ssr.js',
            publicDirectory: `${backendPath}/public`,
            buildDirectory: 'build',
            hotFile: `${backendPath}/public/hot`,
            ssrOutputDirectory: `${backendPath}/bootstrap/ssr`,
            refresh: [
                `${backendPath}/app/**`,
                `${backendPath}/routes/**`,
                `${backendPath}/resources/views/**`,
                `${backendPath}/lang/**`,
            ],
        }),
        vue({
            template: {
                transformAssetUrls: {
                    base: null,
                    includeAbsolute: false,
                },
            },
        }),
    ],
});
