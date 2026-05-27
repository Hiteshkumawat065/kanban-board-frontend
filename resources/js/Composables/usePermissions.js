import { computed } from 'vue';
import { usePage } from '@inertiajs/vue3';

/**
 * Reactive RBAC helper. Reads the current user's roles + permissions
 * from the Inertia shared `auth.user` payload (populated by the backend
 * `HandleInertiaRequests::share()` method).
 *
 * Usage:
 *
 *   const { can, hasRole, isSuperAdmin } = usePermissions();
 *   if (can('roles.manage')) { ... }
 *   if (hasRole('Admin')) { ... }
 *
 * Pass an array to check multiple permissions OR / AND:
 *
 *   can(['roles.manage', 'users.manage'])         // OR
 *   canAll(['roles.manage', 'users.manage'])      // AND
 *
 * Super Admin auto-passes every `can()` check. This mirrors the
 * Gate::before bypass on the backend so the UI never shows a "denied"
 * state for them, and there's no second source of truth to keep in
 * sync with the policies.
 */
export function usePermissions() {
    const page = usePage();

    const user = computed(() => page.props.auth?.user ?? null);
    const roles = computed(() => user.value?.roles ?? []);
    const permissions = computed(() => user.value?.permissions ?? []);
    const isSuperAdmin = computed(
        () => user.value?.is_super_admin === true || roles.value.includes('Super Admin'),
    );

    /**
     * True if the user holds *any* of the supplied permission(s).
     */
    function can(permission) {
        if (!user.value) return false;
        if (isSuperAdmin.value) return true;

        const list = Array.isArray(permission) ? permission : [permission];
        return list.some((p) => permissions.value.includes(p));
    }

    /**
     * True only if the user holds *every* supplied permission.
     */
    function canAll(permissionList) {
        if (!user.value) return false;
        if (isSuperAdmin.value) return true;

        return (permissionList ?? []).every((p) => permissions.value.includes(p));
    }

    function hasRole(role) {
        if (!user.value) return false;
        const list = Array.isArray(role) ? role : [role];
        return list.some((r) => roles.value.includes(r));
    }

    return {
        user,
        roles,
        permissions,
        isSuperAdmin,
        can,
        canAll,
        hasRole,
    };
}
