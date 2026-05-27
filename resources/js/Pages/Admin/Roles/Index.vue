<script setup>
import { ref, computed } from 'vue';
import { Head, Link, router } from '@inertiajs/vue3';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout.vue';
import Modal from '@/Components/Modal.vue';

// Header back button -> dashboard. Mirrors the Workspaces page so admin
// pages have the same navigation affordance as the rest of the app.
function goBack() {
    router.visit('/dashboard');
}

// =============================================================================
// Roles management — list every role with its permission count, plus
// create / rename / delete / sync-permissions actions. Built-in roles
// (Super Admin, Admin, …) are protected against rename + delete server-
// side; the UI surfaces that as a disabled control.
//
// Styling mirrors the rest of the app: indigo-600 primary, slate-100
// hover ghost cancel, rose-600 destructive, and the modal anatomy used
// by Workspaces / Boards (header + close X + scrollable body + footer).
// =============================================================================

const props = defineProps({
    roles: { type: Object, required: true },        // resource collection: { data: [] }
    permissions: { type: Object, required: true },
    system_role_names: { type: Array, default: () => [] },
});

const roleList = computed(() => props.roles?.data ?? []);
const permissionList = computed(() => props.permissions?.data ?? []);
const systemRoleSet = computed(() => new Set(props.system_role_names ?? []));

// Permissions grouped by `group` so the matrix renders in clean
// sections (Workspaces / Boards / Cards / Administration / ...).
const permissionsByGroup = computed(() => {
    const buckets = {};
    permissionList.value.forEach((p) => {
        const g = p.group ?? 'Other';
        if (!buckets[g]) buckets[g] = [];
        buckets[g].push(p);
    });
    return Object.entries(buckets).sort((a, b) => a[0].localeCompare(b[0]));
});

// ---------------------------------------------------------------------------
// Create / edit role modal — single modal reused for both flows. `mode`
// holds 'create' or 'edit' or null (closed).
// ---------------------------------------------------------------------------
const mode = ref(null);          // null | 'create' | 'edit'
const editing = ref(null);       // the role being edited (null in create mode)
const form = ref({ name: '', permissions: [] });
const saving = ref(false);
const errors = ref({});

const modalOpen = computed(() => mode.value !== null);
const modalTitle = computed(() =>
    mode.value === 'edit' ? `Edit role — ${editing.value?.name ?? ''}` : 'New role',
);

function openCreate() {
    editing.value = null;
    form.value = { name: '', permissions: [] };
    errors.value = {};
    mode.value = 'create';
}

function openEdit(role) {
    editing.value = role;
    form.value = {
        name: role.name,
        permissions: [...(role.permissions ?? [])],
    };
    errors.value = {};
    mode.value = 'edit';
}

function closeModal() {
    if (saving.value) return;
    mode.value = null;
    editing.value = null;
}

function togglePermission(name) {
    const idx = form.value.permissions.indexOf(name);
    if (idx === -1) form.value.permissions.push(name);
    else form.value.permissions.splice(idx, 1);
}

// "Select all in group" affordance — handy for the Workspaces / Boards /
// Cards bundles where admins usually want everything ticked at once.
function selectAllInGroup(perms) {
    perms.forEach((p) => {
        if (!form.value.permissions.includes(p.name)) {
            form.value.permissions.push(p.name);
        }
    });
}
function clearAllInGroup(perms) {
    form.value.permissions = form.value.permissions.filter(
        (n) => !perms.some((p) => p.name === n),
    );
}

async function save() {
    saving.value = true;
    errors.value = {};
    try {
        const payload = { name: form.value.name, permissions: form.value.permissions };
        if (mode.value === 'edit' && editing.value) {
            await window.axios.put(`/api/v1/admin/roles/${editing.value.id}`, payload);
        } else {
            await window.axios.post('/api/v1/admin/roles', payload);
        }
        router.reload({ only: ['roles'] });
        mode.value = null;
        editing.value = null;
    } catch (e) {
        errors.value = e?.response?.data?.errors ?? {
            name: [e?.response?.data?.message ?? 'Save failed'],
        };
    } finally {
        saving.value = false;
    }
}

async function destroy(role) {
    if (!confirm(`Delete role "${role.name}"? This cannot be undone.`)) return;
    try {
        await window.axios.delete(`/api/v1/admin/roles/${role.id}`);
        router.reload({ only: ['roles'] });
    } catch (e) {
        alert(e?.response?.data?.message ?? 'Failed to delete role.');
    }
}

function isBuiltIn(role) {
    return systemRoleSet.value.has(role.name);
}
</script>

<template>
    <Head title="Roles" />

    <AuthenticatedLayout>
        <template #header>
            <div class="flex flex-wrap items-center justify-between gap-3">
                <div class="flex min-w-0 items-center gap-3">
                    <!-- Back button -> dashboard -->
                    <button
                        type="button"
                        class="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-200 dark:hover:bg-slate-600"
                        title="Back to dashboard"
                        @click="goBack"
                    >
                        <svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7" />
                        </svg>
                        Back
                    </button>

                    <div class="min-w-0">
                        <!-- Breadcrumb navigation -->
                        <nav class="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400" aria-label="Breadcrumb">
                            <Link href="/dashboard" class="hover:text-slate-700 dark:hover:text-slate-200">
                                Dashboard
                            </Link>
                            <span class="text-slate-400 dark:text-slate-500">/</span>
                            <span class="text-slate-500 dark:text-slate-400">Administration</span>
                            <span class="text-slate-400 dark:text-slate-500">/</span>
                            <span class="font-medium text-slate-700 dark:text-slate-200">
                                Roles
                            </span>
                        </nav>
                        <h2 class="mt-0.5 truncate text-xl font-semibold leading-tight text-gray-800 dark:text-gray-200">
                            Roles
                        </h2>
                    </div>
                </div>

                <button
                    type="button"
                    class="rounded-md bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white shadow-sm transition hover:bg-indigo-700"
                    @click="openCreate"
                >
                    + New role
                </button>
            </div>
        </template>

        <div class="mx-auto px-4 py-6 sm:px-6 lg:px-8">
            <div class="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800">
                <table class="min-w-full divide-y divide-slate-200 dark:divide-slate-700">
                    <thead class="bg-slate-50 dark:bg-slate-700/40">
                        <tr>
                            <th class="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-300">Role</th>
                            <th class="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-300">Permissions</th>
                            <th class="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-300">Users</th>
                            <th class="px-4 py-2"></th>
                        </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-100 dark:divide-slate-700">
                        <tr v-for="role in roleList" :key="role.id">
                            <td class="px-4 py-3 text-sm font-medium text-slate-800 dark:text-slate-100">
                                {{ role.name }}
                                <span
                                    v-if="isBuiltIn(role)"
                                    class="ml-2 inline-flex items-center rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-200"
                                >
                                    Built-in
                                </span>
                            </td>
                            <td class="px-4 py-3 text-sm text-slate-600 dark:text-slate-300">
                                {{ (role.permissions ?? []).length }} granted
                            </td>
                            <td class="px-4 py-3 text-sm text-slate-600 dark:text-slate-300">
                                {{ role.users_count ?? 0 }}
                            </td>
                            <td class="px-4 py-3 text-right text-sm">
                                <button
                                    type="button"
                                    class="rounded-md px-3 py-1.5 text-sm font-medium text-indigo-600 transition hover:bg-indigo-50 dark:text-indigo-300 dark:hover:bg-indigo-500/10"
                                    @click="openEdit(role)"
                                >
                                    Edit
                                </button>
                                <button
                                    v-if="!isBuiltIn(role)"
                                    type="button"
                                    class="ml-1 rounded-md px-3 py-1.5 text-sm font-medium text-rose-600 transition hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-500/10"
                                    @click="destroy(role)"
                                >
                                    Delete
                                </button>
                            </td>
                        </tr>
                        <tr v-if="!roleList.length">
                            <td colspan="4" class="px-4 py-6 text-center text-sm text-slate-500 dark:text-slate-400">
                                No roles yet. Click "+ New role" to add one.
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </div>

        <!-- ============================== Edit / create role modal ==============================
             closeable=false intentionally: the modal must only close via the explicit
             "X" icon in the header or the "Cancel" button in the footer. Both of those
             buttons call closeModal() directly via @click, so disabling the Modal's own
             dismiss paths (backdrop click + Escape key) does NOT break them. This matches
             the convention already used by the Workspaces create modal. -->
        <Modal :show="modalOpen" max-width="3xl" :closeable="false" @close="closeModal">
            <div class="flex flex-col">
                <header class="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-700">
                    <div class="min-w-0">
                        <h3 class="truncate text-base font-semibold text-slate-800 dark:text-slate-100">
                            {{ modalTitle }}
                        </h3>
                        <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                            Tick the permissions this role grants. Built-in role names
                            cannot be renamed but their permissions can be edited.
                        </p>
                    </div>
                    <button
                        type="button"
                        class="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-white"
                        aria-label="Close"
                        :disabled="saving"
                        @click="closeModal"
                    >
                        <svg class="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    </button>
                </header>

                <div class="max-h-[65vh] overflow-y-auto px-5 py-4">
                    <!-- Name field -->
                    <div>
                        <label for="role-name" class="block text-xs font-medium text-slate-600 dark:text-slate-300">
                            Role name <span class="text-rose-500">*</span>
                        </label>
                        <input
                            id="role-name"
                            v-model="form.name"
                            type="text"
                            required
                            :disabled="mode === 'edit' && editing && isBuiltIn(editing)"
                            class="mt-1 w-full rounded-md border-slate-300 text-sm shadow-sm focus:border-indigo-500 focus:ring-indigo-500 disabled:bg-slate-100 disabled:text-slate-500 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 dark:disabled:bg-slate-700/60"
                        />
                        <p
                            v-if="mode === 'edit' && editing && isBuiltIn(editing)"
                            class="mt-1 text-xs text-slate-500 dark:text-slate-400"
                        >
                            Built-in role names are read-only.
                        </p>
                        <p v-if="errors.name?.[0]" class="mt-1 text-xs text-rose-600 dark:text-rose-400">
                            {{ errors.name[0] }}
                        </p>
                    </div>

                    <!-- Permissions matrix -->
                    <div class="mt-5 space-y-5">
                        <section
                            v-for="[group, perms] in permissionsByGroup"
                            :key="group"
                        >
                            <div class="mb-2 flex items-center justify-between">
                                <h4 class="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                    {{ group }}
                                </h4>
                                <div class="flex items-center gap-2 text-xs">
                                    <button
                                        type="button"
                                        class="font-medium text-indigo-600 hover:underline dark:text-indigo-300"
                                        @click="selectAllInGroup(perms)"
                                    >
                                        Select all
                                    </button>
                                    <span class="text-slate-300 dark:text-slate-600">|</span>
                                    <button
                                        type="button"
                                        class="font-medium text-slate-500 hover:underline dark:text-slate-400"
                                        @click="clearAllInGroup(perms)"
                                    >
                                        Clear
                                    </button>
                                </div>
                            </div>

                            <div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                <label
                                    v-for="perm in perms"
                                    :key="perm.id"
                                    class="flex cursor-pointer items-start gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm transition hover:border-indigo-200 hover:bg-indigo-50/50 dark:border-slate-700 dark:bg-slate-700/40 dark:hover:border-indigo-500/40 dark:hover:bg-indigo-500/10"
                                >
                                    <input
                                        type="checkbox"
                                        :checked="form.permissions.includes(perm.name)"
                                        class="mt-0.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                                        @change="togglePermission(perm.name)"
                                    />
                                    <span class="min-w-0 flex-1">
                                        <span class="block truncate font-medium text-slate-800 dark:text-slate-100">{{ perm.label }}</span>
                                        <span class="block truncate text-xs text-slate-500 dark:text-slate-400">{{ perm.name }}</span>
                                    </span>
                                </label>
                            </div>
                        </section>
                    </div>
                </div>

                <footer class="flex items-center justify-end gap-2 border-t border-slate-100 bg-slate-50 px-5 py-3 dark:border-slate-700 dark:bg-slate-700/30">
                    <button
                        type="button"
                        :disabled="saving"
                        class="rounded-md px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 disabled:opacity-50 dark:text-slate-300 dark:hover:bg-slate-700"
                        @click="closeModal"
                    >
                        Cancel
                    </button>
                    <button
                        type="button"
                        :disabled="saving || !form.name.trim()"
                        class="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-50"
                        @click="save"
                    >
                        {{ saving ? 'Saving…' : 'Save' }}
                    </button>
                </footer>
            </div>
        </Modal>
    </AuthenticatedLayout>
</template>
