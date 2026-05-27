import '../css/app.css';
import './bootstrap';

import { createInertiaApp, router } from '@inertiajs/vue3';
import { resolvePageComponent } from 'laravel-vite-plugin/inertia-helpers';
import { createApp, h } from 'vue';
import { ZiggyVue } from 'ziggy-js';

import { installCanDirective } from './Directives/can.js';

const appName = import.meta.env.VITE_APP_NAME || 'Laravel';

createInertiaApp({
    title: (title) => `${title} - ${appName}`,
    resolve: (name) =>
        resolvePageComponent(
            `./Pages/${name}.vue`,
            import.meta.glob('./Pages/**/*.vue'),
        ),
    setup({ el, App, props, plugin }) {
        const app = createApp({ render: () => h(App, props) })
            .use(plugin)
            .use(ZiggyVue);

        // ---------------------------------------------------------------
        // RBAC plumbing:
        //   - `v-can` directive consults Inertia's most recent `auth.user`
        //     payload. We can't call usePage() here because directives run
        //     outside a component setup context, so we close over the
        //     router and read page.props on demand.
        //   - Auto-refreshes after every Inertia visit so the directive
        //     re-evaluates when the user / their permissions change.
        // ---------------------------------------------------------------
        installCanDirective(app, () => router.page?.props?.auth?.user ?? null);

        return app.mount(el);
    },
    progress: {
        color: '#4B5563',
    },
});
