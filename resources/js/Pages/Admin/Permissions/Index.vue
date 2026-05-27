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
// Permissions admin — list the full catalog grouped by surface, and let
// Super Admins mint custom permissions at runtime. Built-in permissions
// (anything in App\Enums\Permission) are protected against deletion
// server-side because controllers + policies reference them by name.
// =============================================================================

const props = defineProps({
    permissions: { type: Object, required: true },
});

const list = computed(() => props.permissions?.data ?? []);

const grouped = computed(() => {
    const buckets = {};
    list.value.forEach((p) => {
        const g = p.group ?? 'Other';
        if (!buckets[g]) buckets[g] = [];
        buckets[g].push(p);
    });
    return Object.entries(buckets).sort((a, b) => a[0].localeCompare(b[0]));
});

// --- Create modal --------------------------------------------------------
const showCreate = ref(false);
const form = ref({ name: '' });
const errors = ref({});
const saving = ref(false);

function openCreate() {
    form.value = { name: '' };
    errors.value = {};
    showCreate.value = true;
}

function closeCreate() {
    if (saving.value) return;
    showCreate.value = false;
}

async function save() {
    saving.value = true;
    errors.value = {};
    try {
        await window.axios.post('/api/v1/admin/permissions', form.value);
        router.reload({ only: ['permissions'] });
        showCreate.value = false;
    } catch (e) {
        errors.value = e?.response?.data?.errors ?? {
            name: [e?.response?.data?.message ?? 'Save failed'],
        };
    } finally {
        saving.value = false;
    }
}

async function destroy(perm) {
    if (perm.group !== 'Custom') {
        alert('Built-in permissions cannot be deleted — they are referenced by policies and controllers in code.');
        return;
    }
    if (!confirm(`Delete permission "${perm.name}"?`)) return;
    try {
        await window.axios.delete(`/api/v1/admin/permissions/${perm.id}`);
        router.reload({ only: ['permissions'] });
    } catch (e) {
        alert(e?.response?.data?.message ?? 'Failed to delete permission.');
    }
}
</script>

<template>
    <Head title="Permissions" />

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
                                Permissions
                            </span>
                        </nav>
                        <h2 class="mt-0.5 truncate text-xl font-semibold leading-tight text-gray-800 dark:text-gray-200">
                            Permissions
                        </h2>
                    </div>
                </div>

                <button
                    type="button"
                    class="rounded-md bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white shadow-sm transition hover:bg-indigo-700"
                    @click="openCreate"
                >
                    + New permission
                </button>
            </div>
        </template>

        <div class="mx-auto space-y-6 px-4 py-6 sm:px-6 lg:px-8">
            <div
                v-for="[group, perms] in grouped"
                :key="group"
                class="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800"
            >
                <div class="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-2 dark:border-slate-700 dark:bg-slate-700/40">
                    <h2 class="text-sm font-semibold text-slate-700 dark:text-slate-200">
                        {{ group }}
                    </h2>
                    <span class="text-xs text-slate-500 dark:text-slate-400">
                        {{ perms.length }} permission{{ perms.length === 1 ? '' : 's' }}
                    </span>
                </div>
                <table class="min-w-full divide-y divide-slate-100 dark:divide-slate-700">
                    <tbody>
                        <tr v-for="perm in perms" :key="perm.id">
                            <td class="px-4 py-2 text-sm">
                                <div class="font-medium text-slate-800 dark:text-slate-100">{{ perm.label }}</div>
                                <div class="text-xs text-slate-500 dark:text-slate-400">{{ perm.name }}</div>
                            </td>
                            <td class="px-4 py-2 text-right">
                                <button
                                    v-if="perm.group === 'Custom'"
                                    type="button"
                                    class="rounded-md px-3 py-1.5 text-sm font-medium text-rose-600 transition hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-500/10"
                                    @click="destroy(perm)"
                                >
                                    Delete
                                </button>
                                <span
                                    v-else
                                    class="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:bg-slate-700 dark:text-slate-400"
                                >
                                    Built-in
                                </span>
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </div>

        <!-- ============================== Create permission modal ==============================
             closeable=false intentionally: dismissal is only allowed via the "X" icon
             in the header or the "Cancel" button in the footer (both wired with
             @click="closeCreate"). Disabling backdrop / Escape dismissal here matches
             the convention used by the Workspaces create modal. -->
        <Modal :show="showCreate" max-width="md" :closeable="false" @close="closeCreate">
            <form class="p-6" @submit.prevent="save">
                <div class="flex items-start justify-between gap-3">
                    <div>
                        <h3 class="text-lg font-semibold text-slate-800 dark:text-slate-100">
                            New permission
                        </h3>
                        <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">
                            Add a custom permission slug that can then be granted to any role.
                        </p>
                    </div>
                    <button
                        type="button"
                        class="rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-700 dark:hover:text-slate-200"
                        title="Close"
                        :disabled="saving"
                        @click="closeCreate"
                    >
                        <svg class="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    </button>
                </div>

                <div class="mt-5">
                    <label for="perm-name" class="block text-xs font-medium text-slate-600 dark:text-slate-300">
                        Permission name <span class="text-rose-500">*</span>
                    </label>
                    <input
                        id="perm-name"
                        v-model="form.name"
                        type="text"
                        required
                        autofocus
                        placeholder="reports.export"
                        class="mt-1 w-full rounded-md border-slate-300 text-sm shadow-sm focus:border-indigo-500 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100"
                    />
                    <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        Use <code>dot.snake_case</code> (e.g. <code>reports.export</code>).
                    </p>
                    <p v-if="errors.name?.[0]" class="mt-1 text-xs text-rose-600 dark:text-rose-400">
                        {{ errors.name[0] }}
                    </p>
                </div>

                <div class="mt-6 flex items-center justify-end gap-2">
                    <button
                        type="button"
                        :disabled="saving"
                        class="rounded-md px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 disabled:opacity-50 dark:text-slate-300 dark:hover:bg-slate-700"
                        @click="closeCreate"
                    >
                        Cancel
                    </button>
                    <button
                        type="submit"
                        :disabled="saving || !form.name.trim()"
                        class="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-50"
                    >
                        {{ saving ? 'Creating…' : 'Create' }}
                    </button>
                </div>
            </form>
        </Modal>
    </AuthenticatedLayout>
</template>
