import defaultTheme from 'tailwindcss/defaultTheme';
import forms from '@tailwindcss/forms';

// Override with KANBAN_BACKEND_PATH if the backend lives somewhere else
// on this machine.
const backendPath =
    process.env.KANBAN_BACKEND_PATH || 'C:/wamp64/www/kanban-board-backend';

/** @type {import('tailwindcss').Config} */
export default {
    content: [
        `${backendPath}/vendor/laravel/framework/src/Illuminate/Pagination/resources/views/*.blade.php`,
        `${backendPath}/storage/framework/views/*.php`,
        `${backendPath}/resources/views/**/*.blade.php`,
        './resources/js/**/*.vue',
    ],

    theme: {
        extend: {
            fontFamily: {
                sans: ['Figtree', ...defaultTheme.fontFamily.sans],
            },
        },
    },

    plugins: [forms],
};
