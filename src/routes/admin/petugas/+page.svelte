<script lang="ts">
	import { enhance } from '$app/forms';
	import { goto } from '$app/navigation';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	let searchQuery = $derived(data.filters.q);

	// State Modal
	let showCreateModal = $state(false);
	let editingPetugas = $state<(typeof data.petugasList)[number] | null>(null);
	let passwordPetugas = $state<(typeof data.petugasList)[number] | null>(null);
	let isSubmitting = $state(false);

	const tipeTabs = [
		{ code: 'ALL', label: 'Semua' },
		{ code: 'ARR', label: 'Petugas PCH' },
		{ code: 'AWLR', label: 'Petugas PDA' },
		{ code: 'AWS', label: 'Petugas PKL (Klimat)' }
	] as const;

	function applyFilter(tipe: string, q: string) {
		const params = new URLSearchParams();
		if (tipe && tipe !== 'ALL') params.set('tipe', tipe);
		if (q.trim()) params.set('q', q.trim());
		const queryString = params.toString();
		goto(queryString ? `?${queryString}` : '?', { keepFocus: true, noScroll: true });
	}

	function handleSearchSubmit(e: SubmitEvent) {
		e.preventDefault();
		applyFilter(data.filters.tipe, searchQuery);
	}

	function formatWaLink(phone: string | null): string | null {
		if (!phone) return null;
		const digits = phone.replace(/\D/g, '');
		if (!digits) return null;
		const normalized = digits.startsWith('0') ? `62${digits.slice(1)}` : digits;
		return `https://wa.me/${normalized}`;
	}

	function formatLastLogin(dateValue: Date | string | null): string {
		if (!dateValue) return 'Belum pernah login';
		const d = new Date(dateValue);
		return new Intl.DateTimeFormat('id-ID', {
			dateStyle: 'medium',
			timeStyle: 'short'
		}).format(d);
	}

	function getTipeBadgeClass(tipe: string | null): string {
		switch ((tipe ?? '').toUpperCase()) {
			case 'ARR':
				return 'badge-info';
			case 'AWLR':
				return 'badge-primary';
			case 'AWS':
				return 'badge-warning';
			default:
				return 'badge-secondary';
		}
	}
</script>

<div class="container py-6 space-y-5">
	<!-- Header Halaman -->
	<div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
		<div>
			<h1 class="h3 mb-1">Manajemen Petugas Pos Hidrologi</h1>
			<p class="text-sm text-gray-500 mb-0">
				Kelola profil petugas pengamat lapangan (PCH, PDA, PKL), akun login, dan status keaktifan.
			</p>
		</div>
		<div>
			<button
				type="button"
				class="btn btn-primary"
				onclick={() => (showCreateModal = true)}
			>
				+ Tambah Petugas
			</button>
		</div>
	</div>

	<!-- Notifikasi Hasil Action -->
	{#if form?.message}
		<div
			class="rounded-md border px-4 py-3 text-sm {form.success
				? 'border-emerald-200 bg-emerald-50 text-emerald-800'
				: 'border-red-200 bg-red-50 text-red-800'}"
		>
			{form.message}
		</div>
	{/if}

	<!-- Bar Filter: Tab Jenis Petugas (PCH / PDA / PKL) & Pencarian -->
	<div class="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 bg-gray-50 p-3.5 rounded-lg border border-gray-200">
		<div class="flex flex-wrap items-center gap-2">
			{#each tipeTabs as tab (tab.code)}
				{@const active = data.filters.tipe === tab.code}
				{@const count = data.counts[tab.code]}
				<button
					type="button"
					onclick={() => applyFilter(tab.code, searchQuery)}
					class="btn btn-sm {active ? 'btn-primary' : 'btn-light'}"
				>
					<span>{tab.label}</span>
					<span
						class="ml-2 inline-flex items-center px-1.5 py-0.2 rounded-full text-[11px] font-semibold {active
							? 'bg-white/20 text-white'
							: 'bg-gray-200 text-gray-700'}"
					>
						{count}
					</span>
				</button>
			{/each}
		</div>

		<form onsubmit={handleSearchSubmit} class="flex items-center gap-2 w-full lg:w-auto">
			<input
				type="search"
				bind:value={searchQuery}
				placeholder="Cari nama, no. WA, username, pos..."
				class="form-control lg:w-72"
			/>
			<button type="submit" class="btn btn-secondary btn-sm">Cari</button>
			{#if data.filters.q || data.filters.tipe !== 'ALL'}
				<button
					type="button"
					class="btn btn-light btn-sm"
					onclick={() => {
						searchQuery = '';
						applyFilter('ALL', '');
					}}
				>
					Reset
				</button>
			{/if}
		</form>
	</div>

	<!-- Tabel Utama Berorientasi UserProfile -->
	<div class="table-responsive">
		<table class="table table-striped table-hover">
			<thead>
				<tr>
					<th class="w-12">No</th>
					<th>Profil Petugas</th>
					<th>No. WhatsApp</th>
					<th>Pos Pantau & Tipe</th>
					<th>Username</th>
					<th>Status Akun</th>
					<th class="text-right">Utilitas & Aksi</th>
				</tr>
			</thead>
			<tbody>
				{#if data.petugasList.length === 0}
					<tr>
						<td colspan="7" class="text-center py-8 text-gray-500">
							Tidak ada data petugas yang sesuai dengan filter saat ini.
						</td>
					</tr>
				{:else}
					{#each data.petugasList as item, idx (item.id)}
						{@const waUrl = formatWaLink(item.phone)}
						<tr class={!item.isActive ? 'opacity-70' : ''}>
							<td class="text-gray-500">{idx + 1}</td>

							<!-- Profil Petugas dari UserProfile -->
							<td>
								<div class="font-semibold text-gray-900">
									{item.fullName || '(Nama belum dilengkapi)'}
								</div>
								<div class="text-xs text-gray-500 mt-0.5">
									{#if item.desa || item.kecamatan || item.kabupaten}
										{[item.desa, item.kecamatan, item.kabupaten].filter(Boolean).join(', ')}
									{:else if item.nik}
										NIK: {item.nik}
									{:else}
										<span class="italic text-gray-400">Alamat profil belum diisi</span>
									{/if}
								</div>
							</td>

							<!-- Nomor WhatsApp -->
							<td>
								{#if item.phone}
									<div class="flex items-center gap-2">
										<span class="font-medium text-gray-800">{item.phone}</span>
										{#if waUrl}
											<a
												href={waUrl}
												target="_blank"
												rel="noopener noreferrer"
												class="badge badge-success hover:underline"
												title="Hubungi via WhatsApp"
											>
												WA ↗
											</a>
										{/if}
									</div>
								{:else}
									<span class="text-xs text-gray-400 italic">-</span>
								{/if}
							</td>

							<!-- Pos Pantau & Tipe (PCH / PDA / PKL) -->
							<td>
								{#if item.posId}
									<div class="flex items-center gap-2">
										<span class="badge {getTipeBadgeClass(item.posTipe)}">
											{item.posTipe || 'POS'}
										</span>
										<span class="font-medium text-gray-800">{item.posNama || '-'}</span>
									</div>
								{:else}
									<span class="badge badge-secondary">Belum Ditugaskan</span>
								{/if}
							</td>

							<!-- Username & Login Terakhir -->
							<td>
								<code class="px-2 py-0.5 rounded bg-gray-100 text-gray-800 text-xs font-mono border border-gray-200">
									{item.username}
								</code>
								<div class="text-[11px] text-gray-400 mt-1">
									{formatLastLogin(item.lastLogin)}
								</div>
							</td>

							<!-- Status Aktif / Pasif -->
							<td>
								{#if item.isActive}
									<span class="badge badge-success">Aktif</span>
								{:else}
									<span class="badge badge-danger">Pasif</span>
								{/if}
							</td>

							<!-- Utilitas: Edit Profil, Set Password, Set Aktif/Pasif -->
							<td>
								<div class="flex items-center justify-end gap-1.5 flex-wrap">
									<button
										type="button"
										class="btn btn-outline-primary btn-xs"
										onclick={() => (editingPetugas = item)}
									>
										Edit Profil
									</button>

									<button
										type="button"
										class="btn btn-outline-secondary btn-xs"
										onclick={() => (passwordPetugas = item)}
									>
										Set Password
									</button>

									<form
										method="POST"
										action="?/toggleStatus"
										use:enhance={() => {
											isSubmitting = true;
											return async ({ update }) => {
												await update();
												isSubmitting = false;
											};
										}}
									>
										<input type="hidden" name="userId" value={item.id} />
										<input type="hidden" name="nextActive" value={String(!item.isActive)} />
										<button
											type="submit"
											disabled={isSubmitting}
											class="btn btn-xs {item.isActive ? 'btn-outline-danger' : 'btn-outline-success'}"
										>
											{item.isActive ? 'Set Pasif' : 'Set Aktif'}
										</button>
									</form>
								</div>
							</td>
						</tr>
					{/each}
				{/if}
			</tbody>
		</table>
	</div>
</div>

<!-- =========================================================
     MODAL 1: TAMBAH PETUGAS BARU
     ========================================================= -->
{#if showCreateModal}
	<div class="modal-backdrop">
		<div class="modal-content modal-lg" role="dialog" aria-modal="true" aria-labelledby="modal-create-title">
			<div class="modal-header">
				<h3 id="modal-create-title">Tambah Petugas Pos Pantau</h3>
				<button type="button" class="btn-close" onclick={() => (showCreateModal = false)}>&times;</button>
			</div>

			<form
				method="POST"
				action="?/create"
				class="form-grid"
				use:enhance={() => {
					isSubmitting = true;
					return async ({ result, update }) => {
						await update();
						isSubmitting = false;
						if (result.type === 'success') {
							showCreateModal = false;
						}
					};
				}}
			>
				<div class="grid grid-cols-1 md:grid-cols-2 gap-4">
					<div class="form-group">
						<label for="create-fullName">Nama Lengkap Petugas *</label>
						<input id="create-fullName" name="fullName" type="text" required placeholder="Nama sesuai KTP" />
					</div>

					<div class="form-group">
						<label for="create-phone">Nomor WhatsApp</label>
						<input id="create-phone" name="phone" type="tel" placeholder="0812xxxxxxxx" />
					</div>

					<div class="form-group">
						<label for="create-posId">Pos Pantau Tugas</label>
						<select id="create-posId" name="posId">
							<option value="">-- Belum Ditugaskan (Opsional) --</option>
							{#each data.posList as p (p.id)}
								<option value={p.id}>[{p.tipe}] {p.nama}</option>
							{/each}
						</select>
					</div>

					<div class="form-group">
						<label for="create-nik">NIK</label>
						<input id="create-nik" name="nik" type="text" maxlength="16" placeholder="16 digit NIK" />
					</div>

					<div class="form-group">
						<label for="create-username">Username Login *</label>
						<input id="create-username" name="username" type="text" required placeholder="contoh: petugas_musi01" />
					</div>

					<div class="form-group">
						<label for="create-password">Password Awal *</label>
						<input id="create-password" name="password" type="password" required minlength="6" placeholder="Minimal 6 karakter" />
					</div>

					<div class="form-group">
						<label for="create-desa">Desa / Kelurahan</label>
						<input id="create-desa" name="desa" type="text" />
					</div>

					<div class="form-group">
						<label for="create-kecamatan">Kecamatan</label>
						<input id="create-kecamatan" name="kecamatan" type="text" />
					</div>

					<div class="form-group">
						<label for="create-kabupaten">Kabupaten / Kota</label>
						<input id="create-kabupaten" name="kabupaten" type="text" />
					</div>

					<div class="form-group">
						<label for="create-pendidikan">Pendidikan Terakhir</label>
						<input id="create-pendidikan" name="pendidikan" type="text" placeholder="SMA / D3 / S1" />
					</div>
				</div>

				<div class="form-actions">
					<button type="button" class="btn btn-light" onclick={() => (showCreateModal = false)}>
						Batal
					</button>
					<button type="submit" class="btn btn-primary" disabled={isSubmitting}>
						{isSubmitting ? 'Menyimpan...' : 'Simpan Petugas'}
					</button>
				</div>
			</form>
		</div>
	</div>
{/if}

<!-- =========================================================
     MODAL 2: EDIT PROFIL PETUGAS
     ========================================================= -->
{#if editingPetugas}
	<div class="modal-backdrop">
		<div class="modal-content modal-lg" role="dialog" aria-modal="true" aria-labelledby="modal-edit-title">
			<div class="modal-header">
				<h3 id="modal-edit-title">Edit Profil Petugas — {editingPetugas.fullName || editingPetugas.username}</h3>
				<button type="button" class="btn-close" onclick={() => (editingPetugas = null)}>&times;</button>
			</div>

			<form
				method="POST"
				action="?/updateProfile"
				class="form-grid"
				use:enhance={() => {
					isSubmitting = true;
					return async ({ result, update }) => {
						await update();
						isSubmitting = false;
						if (result.type === 'success') {
							editingPetugas = null;
						}
					};
				}}
			>
				<input type="hidden" name="userId" value={editingPetugas.id} />

				<div class="grid grid-cols-1 md:grid-cols-2 gap-4">
					<div class="form-group">
						<label for="edit-fullName">Nama Lengkap Petugas *</label>
						<input id="edit-fullName" name="fullName" type="text" required value={editingPetugas.fullName ?? ''} />
					</div>

					<div class="form-group">
						<label for="edit-phone">Nomor WhatsApp</label>
						<input id="edit-phone" name="phone" type="tel" value={editingPetugas.phone ?? ''} />
					</div>

					<div class="form-group">
						<label for="edit-posId">Pos Pantau Tugas</label>
						<select id="edit-posId" name="posId" value={editingPetugas.posId ?? ''}>
							<option value="">-- Belum Ditugaskan --</option>
							{#each data.posList as p (p.id)}
								<option value={p.id}>[{p.tipe}] {p.nama}</option>
							{/each}
						</select>
					</div>

					<div class="form-group">
						<label for="edit-username">Username Login *</label>
						<input id="edit-username" name="username" type="text" required value={editingPetugas.username} />
					</div>

					<div class="form-group">
						<label for="edit-nik">NIK</label>
						<input id="edit-nik" name="nik" type="text" maxlength="16" value={editingPetugas.nik ?? ''} />
					</div>

					<div class="form-group">
						<label for="edit-pendidikan">Pendidikan Terakhir</label>
						<input id="edit-pendidikan" name="pendidikan" type="text" value={editingPetugas.pendidikan ?? ''} />
					</div>

					<div class="form-group">
						<label for="edit-desa">Desa / Kelurahan</label>
						<input id="edit-desa" name="desa" type="text" value={editingPetugas.desa ?? ''} />
					</div>

					<div class="form-group">
						<label for="edit-kecamatan">Kecamatan</label>
						<input id="edit-kecamatan" name="kecamatan" type="text" value={editingPetugas.kecamatan ?? ''} />
					</div>

					<div class="form-group md:col-span-2">
						<label for="edit-kabupaten">Kabupaten / Kota</label>
						<input id="edit-kabupaten" name="kabupaten" type="text" value={editingPetugas.kabupaten ?? ''} />
					</div>
				</div>

				<div class="form-actions">
					<button type="button" class="btn btn-light" onclick={() => (editingPetugas = null)}>
						Batal
					</button>
					<button type="submit" class="btn btn-primary" disabled={isSubmitting}>
						{isSubmitting ? 'Menyimpan...' : 'Simpan Perubahan'}
					</button>
				</div>
			</form>
		</div>
	</div>
{/if}

<!-- =========================================================
     MODAL 3: UTILITAS SET / RESET PASSWORD
     ========================================================= -->
{#if passwordPetugas}
	<div class="modal-backdrop">
		<div class="modal-content modal-sm" role="dialog" aria-modal="true" aria-labelledby="modal-pwd-title">
			<div class="modal-header">
				<h3 id="modal-pwd-title">Set Password Petugas</h3>
				<button type="button" class="btn-close" onclick={() => (passwordPetugas = null)}>&times;</button>
			</div>

			<form
				method="POST"
				action="?/setPassword"
				class="form-grid"
				use:enhance={() => {
					isSubmitting = true;
					return async ({ result, update }) => {
						await update();
						isSubmitting = false;
						if (result.type === 'success') {
							passwordPetugas = null;
						}
					};
				}}
			>
				<input type="hidden" name="userId" value={passwordPetugas.id} />

				<div class="rounded-md bg-gray-50 border border-gray-200 p-3 text-xs text-gray-600">
					<div>Petugas: <strong class="text-gray-900">{passwordPetugas.fullName || '-'}</strong></div>
					<div class="mt-0.5">Username: <code class="font-mono font-semibold text-gray-800">{passwordPetugas.username}</code></div>
				</div>

				<div class="form-group">
					<label for="new-password">Password Baru *</label>
					<input
						id="new-password"
						name="newPassword"
						type="password"
						required
						minlength="6"
						placeholder="Minimal 6 karakter"
					/>
				</div>

				<div class="form-group">
					<label for="confirm-password">Ulangi Password Baru *</label>
					<input
						id="confirm-password"
						name="confirmPassword"
						type="password"
						required
						minlength="6"
						placeholder="Ketik ulang password baru"
					/>
				</div>

				<div class="form-actions">
					<button type="button" class="btn btn-light" onclick={() => (passwordPetugas = null)}>
						Batal
					</button>
					<button type="submit" class="btn btn-warning" disabled={isSubmitting}>
						{isSubmitting ? 'Memproses...' : 'Simpan Password'}
					</button>
				</div>
			</form>
		</div>
	</div>
{/if}