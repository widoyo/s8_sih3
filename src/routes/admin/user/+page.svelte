<script lang="ts">
	import type { PageData, ActionData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	// State modal & form
	let selectedUser = $state<{ id: number; username: string } | null>(null);
	let newPassword = $state('');
	let isPasswordValid = $derived(newPassword.length >= 4);

	function openSetPasswordModal(user: { id: number; username: string }) {
		selectedUser = user;
		newPassword = '';
	}

	function closeModal() {
		selectedUser = null;
		newPassword = '';
	}

	function handleKeydown(event: KeyboardEvent) {
		if (event.key === 'Escape' && selectedUser) {
			closeModal();
		}
	}
</script>

<svelte:window onkeydown={handleKeydown} />

<div class="space-y-4">
	<!-- Header Halaman -->
	<div class="flex items-center justify-between border-b border-gray-200 pb-3">
		<div>
			<h1 class="mb-0.5 text-xl font-bold text-gray-900">Kelola User</h1>
			<p class="mb-0 text-xs text-gray-500">Daftar pengguna terdaftar dan manajemen kredensial</p>
		</div>
	</div>

	<!-- Alert Umpan Balik -->
	{#if form?.message}
		<div
			role="alert"
			class="rounded-lg border px-3.5 py-2.5 text-xs font-medium {form.success
				? 'border-emerald-200 bg-emerald-50 text-emerald-800'
				: 'border-red-200 bg-red-50 text-red-800'}"
		>
			{form.message}
		</div>
	{/if}

	<!-- Tabel Daftar User -->
	<div class="table-responsive">
		<table class="table table-hover">
			<thead>
				<tr>
					<th class="px-3 py-2.5">Username</th>
					<th class="px-3 py-2.5">Role</th>
					<th class="px-3 py-2.5">Lembaga</th>
					<th class="px-3 py-2.5">Terakhir Login</th>
					<th class="px-3 py-2.5 text-right">Aksi</th>
				</tr>
			</thead>
			<tbody>
				{#each data.users as u (u.id)}
					<tr>
						<td class="px-3 py-2.5 font-semibold text-gray-900">{u.username}</td>
						<td class="px-3 py-2.5">
							{#if u.isAdmin}
								<span class="badge badge-primary text-[11px]">Super Admin</span>
							{:else if u.lembagaId}
								<span class="badge badge-info text-[11px]">Admin Lembaga</span>
							{:else}
								<span class="badge badge-secondary text-[11px]">Petugas</span>
							{/if}
						</td>
						<td class="px-3 py-2.5 text-xs text-gray-700">{u.lembagaNama || '-'}</td>
						<td class="px-3 py-2.5 text-xs text-gray-500">
							{u.lastLogin ? new Date(u.lastLogin).toLocaleString('id-ID') : 'Belum pernah'}
						</td>
						<td class="px-3 py-2.5 text-right">
							<button
								type="button"
								class="inline-flex cursor-pointer items-center rounded-md px-2.5 py-1 text-xs font-semibold text-amber-700 transition-colors hover:bg-amber-50 hover:text-amber-800"
								onclick={() => openSetPasswordModal(u)}
							>
								Set Password
							</button>
						</td>
					</tr>
				{:else}
					<tr>
						<td colspan="5" class="py-8 text-center text-xs text-gray-500">
							Tidak ada data user.
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
</div>

<!-- Modal Set Password -->
{#if selectedUser}
	<div
		class="modal-backdrop"
		role="dialog"
		aria-modal="true"
		aria-labelledby="modal-set-pwd-title"
		tabindex="-1"
		onclick={(e) => e.target === e.currentTarget && closeModal()}
		onkeydown={(e) => e.key === 'Escape' && closeModal()}
	>
		<div class="modal-content modal-sm">
			<div class="modal-header">
				<div>
					<h3 id="modal-set-pwd-title">Set Password Baru</h3>
					<p class="mb-0 text-xs text-gray-500">
						Ubah kata sandi untuk user: <strong class="text-blue-600">{selectedUser.username}</strong>
					</p>
				</div>
				<button type="button" class="btn-close" aria-label="Tutup modal" onclick={closeModal}>
					&times;
				</button>
			</div>

			<form
				method="POST"
				action="?/setPassword"
				class="form-grid"
				onsubmit={() => setTimeout(closeModal, 100)}
			>
				<input type="hidden" name="userId" value={selectedUser.id} />

				<div class="form-group">
					<label for="newPassword">Password Baru (min 4 karakter)</label>
					<input
						id="newPassword"
						name="newPassword"
						type="password"
						placeholder="Masukkan password baru"
						bind:value={newPassword}
						required
					/>
				</div>

				<div class="form-actions">
					<button type="button" class="btn btn-light btn-xs" onclick={closeModal}>Batal</button>
					<button type="submit" class="btn btn-warning btn-xs" disabled={!isPasswordValid}>
						Simpan Password
					</button>
				</div>
			</form>
		</div>
	</div>
{/if}