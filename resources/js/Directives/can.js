/**
 * `v-can` directive — hide an element when the current user is missing
 * the required permission(s). Sugar over the `usePermissions` composable
 * for the common case of conditionally rendering a button or menu link.
 *
 * Usage:
 *
 *   <button v-can="'roles.manage'">Create role</button>
 *   <Link v-can="['users.manage', 'roles.manage']">Admin</Link>
 *   <a v-can.role="'Admin'">Admin-only link</a>
 *
 * Without `.role`, the value is interpreted as one or more permission
 * keys (OR logic — element renders if the user has any of them).
 * With `.role`, the value is interpreted as one or more role names.
 *
 * Elements failing the check are removed from layout (display:none)
 * rather than v-if'd out, so the directive can be added to existing
 * markup without rewriting it as a conditional.
 *
 * Backend remains the source of truth — this directive is UX-only and
 * does not replace server-side authorization (policies + middleware).
 */

function buildChecker(app) {
    return (binding, user) => {
        if (!user) return false;
        if (user.is_super_admin || (user.roles ?? []).includes('Super Admin')) {
            return true;
        }

        const value = binding.value;
        const list = Array.isArray(value) ? value : [value];

        if (binding.modifiers.role) {
            return list.some((r) => (user.roles ?? []).includes(r));
        }

        return list.some((p) => (user.permissions ?? []).includes(p));
    };
}

export function installCanDirective(app, getUser) {
    const check = buildChecker(app);

    function apply(el, binding) {
        const allowed = check(binding, getUser());
        if (!allowed) {
            el.style.display = 'none';
        } else {
            // Restore any previous inline display; defaults to '' so the
            // element falls back to its CSS-driven layout (block/flex/...).
            el.style.display = '';
        }
    }

    app.directive('can', {
        mounted: apply,
        updated: apply,
    });
}
