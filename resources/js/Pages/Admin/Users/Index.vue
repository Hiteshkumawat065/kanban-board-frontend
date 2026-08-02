<script setup>
import { ref, computed, watch } from 'vue';
import { Head, Link, router } from '@inertiajs/vue3';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout.vue';
import Modal from '@/Components/Modal.vue';

// Header back button -> dashboard. Mirrors the Workspaces page so admin
// pages have the same navigation affordance as the rest of the app.
function goBack() {
    router.visit('/dashboard');
}

// =============================================================================
// Users admin — search the user directory, then open any user to manage:
//   - their global roles (Spatie),
//   - their workspace assignments (workspace_members pivot),
//   - their board assignments  (board_members  pivot).
//
// A single tabbed modal handles all three so admins don't have to navigate
// through multiple screens to set up a single user. UI follows the
// existing project conventions (indigo-600 primary, slate ghost cancel,
// header + close X + scrollable body modal anatomy).
// =============================================================================

const props = defineProps({
    users: { type: Object, required: true },     // resource collection { data, links, meta }
    filters: { type: Object, default: () => ({ search: '' }) },
    all_roles: { type: Array, default: () => [] },
    all_workspaces: { type: Array, default: () => [] },
    all_boards: { type: Array, default: () => [] },
});

const userList = computed(() => props.users?.data ?? []);

// --- Search --------------------------------------------------------------
// Live / debounced search - mirrors the EmailTemplates Index page so the
// admin pages share one UX pattern. We debounce by 350ms so a quick typist
// doesn't fire one request per keystroke, and use preserveScroll +
// preserveState + replace so the user stays where they are in the list
// and the browser history doesn't fill up with intermediate keystroke URLs.
const search = ref(props.filters.search ?? '');

let searchTimer = null;
function applySearch() {
    const payload = {};
    if (search.value) {
        payload.search = search.value;
    }
    router.get(route('admin.users.index'), payload, {
        preserveScroll: true,
        preserveState: true,
        replace: true,
    });
}

watch(search, () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => applySearch(), 350);
});

// --- Edit modal state ----------------------------------------------------
const editingId = ref(null);
const editingUser = ref(null);
const loading = ref(false);
const saving = ref(false);
const activeTab = ref('roles');

const selectedRoles = ref([]);
const workspaceAssignments = ref([]); // [{ id, name, role }]
const boardAssignments = ref([]);     // [{ id, name, workspace_id, role }]

async function openEdit(user) {
    editingId.value = user.id;
    activeTab.value = 'roles';
    loading.value = true;
    try {
        const { data } = await window.axios.get(`/api/v1/admin/users/${user.id}`);
        editingUser.value = data.data;
        selectedRoles.value = [...(data.data.roles ?? [])];
        workspaceAssignments.value = (data.data.workspaces ?? []).map((w) => ({
            id: w.id,
            name: w.name,
            role: w.role ?? 'member',
        }));
        boardAssignments.value = (data.data.boards ?? []).map((b) => ({
            id: b.id,
            name: b.name,
            workspace_id: b.workspace_id,
            role: b.role ?? 'member',
        }));
    } finally {
        loading.value = false;
    }
}

function closeEdit() {
    if (saving.value) return;
    editingId.value = null;
    editingUser.value = null;
}

// --- Role tab ------------------------------------------------------------
function toggleRole(name) {
    const idx = selectedRoles.value.indexOf(name);
    if (idx === -1) selectedRoles.value.push(name);
    else selectedRoles.value.splice(idx, 1);
}

async function saveRoles() {
    saving.value = true;
    try {
        await window.axios.put(`/api/v1/admin/users/${editingUser.value.id}/roles`, {
            roles: selectedRoles.value,
        });
        router.reload({ only: ['users'] });
    } finally {
        saving.value = false;
    }
}

// --- Workspaces tab ------------------------------------------------------
const wsRoles = ['owner', 'admin', 'member'];

const availableWorkspaces = computed(() => {
    const assignedIds = new Set(workspaceAssignments.value.map((w) => w.id));
    return props.all_workspaces.filter((w) => !assignedIds.has(w.id));
});

const newWsId = ref('');
const newWsRole = ref('member');

function addWorkspace() {
    if (!newWsId.value) return;
    const ws = props.all_workspaces.find((w) => w.id === Number(newWsId.value));
    if (!ws) return;
    workspaceAssignments.value.push({ id: ws.id, name: ws.name, role: newWsRole.value });
    newWsId.value = '';
    newWsRole.value = 'member';
}

function removeWorkspace(id) {
    workspaceAssignments.value = workspaceAssignments.value.filter((w) => w.id !== id);
}

async function saveWorkspaces() {
    saving.value = true;
    try {
        await window.axios.put(`/api/v1/admin/users/${editingUser.value.id}/workspaces`, {
            workspaces: workspaceAssignments.value.map((w) => ({ id: w.id, role: w.role })),
        });
        router.reload({ only: ['users'] });
    } finally {
        saving.value = false;
    }
}

// --- Boards tab ----------------------------------------------------------
const boardRoles = ['admin', 'member', 'observer'];

const availableBoards = computed(() => {
    const assignedIds = new Set(boardAssignments.value.map((b) => b.id));
    return props.all_boards.filter((b) => !assignedIds.has(b.id));
});

const newBoardId = ref('');
const newBoardRole = ref('member');

function addBoard() {
    if (!newBoardId.value) return;
    const b = props.all_boards.find((b) => b.id === Number(newBoardId.value));
    if (!b) return;
    boardAssignments.value.push({
        id: b.id,
        name: b.name,
        workspace_id: b.workspace_id,
        role: newBoardRole.value,
    });
    newBoardId.value = '';
    newBoardRole.value = 'member';
}

function removeBoard(id) {
    boardAssignments.value = boardAssignments.value.filter((b) => b.id !== id);
}

async function saveBoards() {
    saving.value = true;
    try {
        await window.axios.put(`/api/v1/admin/users/${editingUser.value.id}/boards`, {
            boards: boardAssignments.value.map((b) => ({ id: b.id, role: b.role })),
        });
        router.reload({ only: ['users'] });
    } finally {
        saving.value = false;
    }
}

// Save handler for the active tab — wires the single footer "Save"
// button to the right endpoint depending on which tab is open.
async function saveActiveTab() {
    if (activeTab.value === 'roles') return saveRoles();
    if (activeTab.value === 'workspaces') return saveWorkspaces();
    if (activeTab.value === 'boards') return saveBoards();
}

const tabs = [
    { key: 'roles', label: 'Roles' },
    { key: 'workspaces', label: 'Workspaces' },
    { key: 'boards', label: 'Boards' },
];
</script>

<template>
    <Head title="Users" />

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
                                Users
                            </span>
                        </nav>
                        <h2 class="mt-0.5 truncate text-xl font-semibold leading-tight text-gray-800 dark:text-gray-200">
                            Users
                        </h2>
                    </div>
                </div>

                <!-- Live, debounced search - same anatomy as the EmailTemplates Index page:
                     an inline magnifying-glass icon, no submit button. Typing triggers
                     `applySearch()` via the watcher in <script setup> after a 350ms pause. -->
                <div class="relative w-64">
                    <span class="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                        <svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-4.35-4.35M17 11a6 6 0 11-12 0 6 6 0 0112 0z" />
                        </svg>
                    </span>
                    <input
                        v-model="search"
                        type="search"
                        placeholder="Search by name or email..."
                        class="w-full rounded-md border-slate-200 bg-slate-50 py-1.5 pl-9 pr-3 text-sm placeholder-slate-400 focus:border-indigo-500 focus:bg-white focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-900/40 dark:text-slate-100"
                    />
                </div>
            </div>
        </template>

        <div class="mx-auto px-4 py-6 sm:px-6 lg:px-8">
            <div class="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800">
                <table class="min-w-full divide-y divide-slate-200 dark:divide-slate-700">
                    <thead class="bg-slate-50 dark:bg-slate-700/40">
                        <tr>
                            <th class="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-300">User</th>
                            <th class="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-300">Roles</th>
                            <th class="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-300">Workspaces</th>
                            <th class="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-300">Boards</th>
                            <th class="px-4 py-2"></th>
                        </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-100 dark:divide-slate-700">
                        <tr v-for="u in userList" :key="u.id">
                            <td class="px-4 py-3 text-sm">
                                <div class="font-medium text-slate-800 dark:text-slate-100">{{ u.name }}</div>
                                <div class="text-xs text-slate-500 dark:text-slate-400">{{ u.email }}</div>
                            </td>
                            <td class="px-4 py-3">
                                <span
                                    v-for="r in u.roles"
                                    :key="r"
                                    class="mr-1 inline-flex items-center rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-200"
                                >
                                    {{ r }}
                                </span>
                                <span v-if="!u.roles?.length" class="text-xs italic text-slate-400">
                                    No role
                                </span>
                            </td>
                            <td class="px-4 py-3 text-sm text-slate-600 dark:text-slate-300">
                                {{ u.workspaces_count ?? 0 }}
                            </td>
                            <td class="px-4 py-3 text-sm text-slate-600 dark:text-slate-300">
                                {{ u.boards_count ?? 0 }}
                            </td>
                            <td class="px-4 py-3 text-right text-sm">
                                <button
                                    type="button"
                                    class="rounded-md px-3 py-1.5 text-sm font-medium text-indigo-600 transition hover:bg-indigo-50 dark:text-indigo-300 dark:hover:bg-indigo-500/10"
                                    @click="openEdit(u)"
                                >
                                    Manage
                                </button>
                            </td>
                        </tr>
                        <tr v-if="!userList.length">
                            <td colspan="5" class="px-4 py-6 text-center text-sm text-slate-500 dark:text-slate-400">
                                No users match the current filter.
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </div>

        <!-- ============================== Manage user modal ==============================
             closeable=false intentionally: the only ways to dismiss this modal are the
             "X" icon in the header and the "Close" button in the footer. Both call
             closeEdit() directly via @click, so disabling the Modal's own dismiss paths
             (backdrop click + Escape key) does NOT break them. This matches the
             convention already used by the Workspaces create modal. -->
        <Modal :show="editingId !== null" max-width="3xl" :closeable="false" @close="closeEdit">
            <div class="flex flex-col">
                <header class="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-700">
                    <div class="min-w-0">
                        <h3 class="truncate text-base font-semibold text-slate-800 dark:text-slate-100">
                            <template v-if="editingUser">{{ editingUser.name }}</template>
                            <template v-else>Loading…</template>
                        </h3>
                        <p v-if="editingUser" class="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                            {{ editingUser.email }}
                        </p>
                    </div>
                    <button
                        type="button"
                        class="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-white"
                        aria-label="Close"
                        :disabled="saving"
                        @click="closeEdit"
                    >
                        <svg class="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    </button>
                </header>

                <div v-if="loading" class="px-5 py-12 text-center text-sm text-slate-500 dark:text-slate-400">
                    Loading…
                </div>

                <template v-else-if="editingUser">
                    <!-- Tabs -->
                    <div class="border-b border-slate-100 px-5 dark:border-slate-700">
                        <nav class="-mb-px flex gap-2">
                            <button
                                v-for="t in tabs"
                                :key="t.key"
                                type="button"
                                class="border-b-2 px-3 py-2 text-sm font-medium transition"
                                :class="activeTab === t.key
                                    ? 'border-indigo-500 text-indigo-700 dark:text-indigo-300'
                                    : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700 dark:hover:border-slate-600 dark:hover:text-slate-200'"
                                @click="activeTab = t.key"
                            >
                                {{ t.label }}
                            </button>
                        </nav>
                    </div>

                    <div class="max-h-[60vh] overflow-y-auto px-5 py-4">
                        <!-- Roles tab -->
                        <div v-if="activeTab === 'roles'">
                            <p class="mb-3 text-xs text-slate-500 dark:text-slate-400">
                                Roles control which buttons and screens the user can access app-wide.
                            </p>
                            <div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                <label
                                    v-for="r in all_roles"
                                    :key="r"
                                    class="flex cursor-pointer items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm transition hover:border-indigo-200 hover:bg-indigo-50/50 dark:border-slate-700 dark:bg-slate-700/40 dark:hover:border-indigo-500/40 dark:hover:bg-indigo-500/10"
                                >
                                    <input
                                        type="checkbox"
                                        :checked="selectedRoles.includes(r)"
                                        class="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                                        @change="toggleRole(r)"
                                    />
                                    <span class="text-slate-800 dark:text-slate-100">{{ r }}</span>
                                </label>
                            </div>
                        </div>

                        <!-- Workspaces tab -->
                        <div v-if="activeTab === 'workspaces'">
                            <p class="mb-3 text-xs text-slate-500 dark:text-slate-400">
                                Workspaces the user has access to. The "role" maps to the existing
                                <code>workspace_members.role</code> column (owner / admin / member).
                            </p>

                            <div class="mb-4 flex flex-wrap items-center gap-2">
                                <select
                                    v-model="newWsId"
                                    class="rounded-md border-slate-300 text-sm shadow-sm focus:border-indigo-500 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100"
                                >
                                    <option value="">— pick workspace —</option>
                                    <option
                                        v-for="w in availableWorkspaces"
                                        :key="w.id"
                                        :value="w.id"
                                    >
                                        {{ w.name }}
                                    </option>
                                </select>
                                <select
                                    v-model="newWsRole"
                                    class="rounded-md border-slate-300 text-sm shadow-sm focus:border-indigo-500 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100"
                                >
                                    <option v-for="r in wsRoles" :key="r" :value="r">{{ r }}</option>
                                </select>
                                <button
                                    type="button"
                                    :disabled="!newWsId"
                                    class="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-200 dark:hover:bg-slate-600"
                                    @click="addWorkspace"
                                >
                                    Add
                                </button>
                            </div>

                            <div
                                v-if="!workspaceAssignments.length"
                                class="rounded-md border border-dashed border-slate-200 px-4 py-6 text-center text-sm italic text-slate-400 dark:border-slate-600 dark:text-slate-500"
                            >
                                No workspace assignments yet.
                            </div>
                            <ul v-else class="divide-y divide-slate-100 rounded-md border border-slate-200 dark:divide-slate-700 dark:border-slate-700">
                                <li
                                    v-for="w in workspaceAssignments"
                                    :key="w.id"
                                    class="flex items-center gap-3 px-3 py-2"
                                >
                                    <span class="flex-1 truncate text-sm font-medium text-slate-800 dark:text-slate-100">
                                        {{ w.name }}
                                    </span>
                                    <select
                                        v-model="w.role"
                                        class="rounded-md border-slate-300 text-xs shadow-sm focus:border-indigo-500 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100"
                                    >
                                        <option v-for="r in wsRoles" :key="r" :value="r">{{ r }}</option>
                                    </select>
                                    <button
                                        type="button"
                                        class="rounded-md p-1 text-rose-500 transition hover:bg-rose-50 dark:hover:bg-rose-500/10"
                                        title="Remove"
                                        @click="removeWorkspace(w.id)"
                                    >
                                        <svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
                                        </svg>
                                    </button>
                                </li>
                            </ul>
                        </div>

                        <!-- Boards tab -->
                        <div v-if="activeTab === 'boards'">
                            <p class="mb-3 text-xs text-slate-500 dark:text-slate-400">
                                Boards the user has explicit access to. Useful for Developer /
                                Designer / QA / Mentor roles that should only see specific boards
                                inside a shared workspace.
                            </p>

                            <div class="mb-4 flex flex-wrap items-center gap-2">
                                <select
                                    v-model="newBoardId"
                                    class="rounded-md border-slate-300 text-sm shadow-sm focus:border-indigo-500 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100"
                                >
                                    <option value="">— pick board —</option>
                                    <option
                                        v-for="b in availableBoards"
                                        :key="b.id"
                                        :value="b.id"
                                    >
                                        {{ b.name }}
                                    </option>
                                </select>
                                <select
                                    v-model="newBoardRole"
                                    class="rounded-md border-slate-300 text-sm shadow-sm focus:border-indigo-500 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100"
                                >
                                    <option v-for="r in boardRoles" :key="r" :value="r">{{ r }}</option>
                                </select>
                                <button
                                    type="button"
                                    :disabled="!newBoardId"
                                    class="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-200 dark:hover:bg-slate-600"
                                    @click="addBoard"
                                >
                                    Add
                                </button>
                            </div>

                            <div
                                v-if="!boardAssignments.length"
                                class="rounded-md border border-dashed border-slate-200 px-4 py-6 text-center text-sm italic text-slate-400 dark:border-slate-600 dark:text-slate-500"
                            >
                                No board assignments yet.
                            </div>
                            <ul v-else class="divide-y divide-slate-100 rounded-md border border-slate-200 dark:divide-slate-700 dark:border-slate-700">
                                <li
                                    v-for="b in boardAssignments"
                                    :key="b.id"
                                    class="flex items-center gap-3 px-3 py-2"
                                >
                                    <span class="flex-1 truncate text-sm font-medium text-slate-800 dark:text-slate-100">
                                        {{ b.name }}
                                    </span>
                                    <select
                                        v-model="b.role"
                                        class="rounded-md border-slate-300 text-xs shadow-sm focus:border-indigo-500 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100"
                                    >
                                        <option v-for="r in boardRoles" :key="r" :value="r">{{ r }}</option>
                                    </select>
                                    <button
                                        type="button"
                                        class="rounded-md p-1 text-rose-500 transition hover:bg-rose-50 dark:hover:bg-rose-500/10"
                                        title="Remove"
                                        @click="removeBoard(b.id)"
                                    >
                                        <svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
                                        </svg>
                                    </button>
                                </li>
                            </ul>
                        </div>
                    </div>

                    <footer class="flex items-center justify-end gap-2 border-t border-slate-100 bg-slate-50 px-5 py-3 dark:border-slate-700 dark:bg-slate-700/30">
                        <button
                            type="button"
                            :disabled="saving"
                            class="rounded-md px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 disabled:opacity-50 dark:text-slate-300 dark:hover:bg-slate-700"
                            @click="closeEdit"
                        >
                            Close
                        </button>
                        <button
                            type="button"
                            :disabled="saving"
                            class="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-50"
                            @click="saveActiveTab"
                        >
                            {{ saving ? 'Saving…' : `Save ${activeTab}` }}
                        </button>
                    </footer>
                </template>
            </div>
        </Modal>
    </AuthenticatedLayout>
</template>
