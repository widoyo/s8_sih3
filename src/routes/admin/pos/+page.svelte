<script lang="ts">
	import type { PageData, ActionData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	type PosItem = (typeof data.posList)[number];

	let selectedPos = $state<PosItem | null>(null);
	let isModalOpen = $state(false);

	// Form states
	let nama = $state('');
	let kode = $state('');
	let tipe = $state('CH');
	let lat = $state('');
	let lon = $state('');
	let elevasi = $state('');
	let atabStationId = $state('');
	let flowDirectionDegrees = $state('');
	let status = $state('AKTIF');
	let lembagaId = $state('');
	let dasId = $state('');

	let isFormValid = $derived(
		nama.trim().length >= 2 && kode.trim().length >= 2 && lat !== '' && lon !== ''
	);

	function openModal(posItem?: PosItem) {
		if (posItem) {
			selectedPos = posItem;
			nama = posItem.nama;
			kode = posItem.kode || '';
			tipe = posItem.tipe;
			lat = posItem.lat?.toString() || '';
			lon = posItem.lon?.toString() || '';
			elevasi = posItem.elevasi !== null && posItem.elevasi !== undefined ? posItem.elevasi.toString() : '';
			atabStationId = posItem.atabStationId?.toString() || '';
			flowDirectionDegrees =
				posItem.flowDirectionDegrees !== null && posItem.flowDirectionDegrees !== undefined
					? posItem.flowDirectionDegrees.toString()
					: '';
			status = posItem.status || 'AKTIF';
			lembagaId = posItem.lembagaId ? posItem.lembagaId.toString() : '';
			dasId = posItem.dasId ? posItem.dasId.toString() : '';
		} else {
			selectedPos = null;
			nama = '';
			kode = '';
			tipe = 'CH';
			lat = '';
			lon = '';
			elevasi = '';
			atabStationId = '';
			flowDirectionDegrees = '';
			status = 'AKTIF';
			lembagaId = data.userLembagaId ? data.userLembagaId.toString() : '';
			dasId = '';
		}
		isModalOpen = true;
	}

	function closeModal() {
		isModalOpen = false;
	}

	function handleKeydown(event: KeyboardEvent) {
		if (event.key === 'Escape' && isModalOpen) {
			closeModal();
		}
	}
</script>

<svelte:window onkeydown={handleKeydown} />

<div class="space-y-4">
	<!-- Header -->
	<div
		class="flex flex-col justify-between gap-2 border-b border-gray-200 pb-3 sm:flex-row sm:items-center"
	>
		<div>
			<h1 class="mb-0.5 text-xl font-bold text-gray-900">Kelola Pos Hidrologi</h1>
			<p class="mb-0 text-xs text-gray-500">
				Stasiun curah hujan, duga air, klimatologi, dan CCTV
			</p>
		</div>
		<button
			type="button"
			class="btn btn-primary btn-xs sm:btn-sm self-start sm:self-auto"
			onclick={() => openModal()}
		>
			+ Tambah Pos
		</button>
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

	<!-- Tabel Daftar Pos -->
	<div class="table-responsive">
		<table class="table table-hover">
			<thead>
				<tr>
					<th class="px-3 py-2.5">ID</th>
					<th class="px-3 py-2.5">Nama Pos</th>
					<th class="px-3 py-2.5">Tipe</th>
					<th class="px-3 py-2.5">Koordinat</th>
					<th class="px-3 py-2.5">DAS / Lembaga</th>
					<th class="px-3 py-2.5">Status</th>
					<th class="px-3 py-2.5 text-right">Aksi</th>
				</tr>
			</thead>
			<tbody>
				{#each data.posList as item (item.id)}
					<tr>
						<td class="px-3 py-2.5 font-mono text-xs font-bold text-gray-800">
							{item.id}
							{#if item.kode !== null}/ {item.kode}{/if}
						</td>
						<td class="px-3 py-2.5 font-semibold text-gray-900">{item.nama}</td>
						<td class="px-3 py-2.5">
							<span
								class="badge text-[11px] {item.tipe === 'CH'
									? 'badge-info'
									: item.tipe === 'DUGA AIR'
										? 'badge-primary'
										: item.tipe === 'KLIMAT'
											? 'badge-warning'
											: item.tipe === 'CCTV'
												? 'bg-purple-100 text-purple-800'
												: 'badge-secondary'}"
							>
								{item.tipe}
							</span>
						</td>
						<td class="px-3 py-2.5 font-mono text-xs text-gray-700">
							{item.lat}, {item.lon}
							{#if item.elevasi !== null && item.elevasi !== undefined}
								<span class="text-gray-400">({item.elevasi} m)</span>
							{/if}
						</td>
						<td class="px-3 py-2.5 text-xs text-gray-700">
							<div>{item.dasNama || '-'}</div>
							<div class="text-[11px] text-gray-400">{item.lembagaNama || '-'}</div>
						</td>
						<td class="px-3 py-2.5">
							<span
								class="badge text-[11px] {item.status === 'AKTIF'
									? 'badge-success'
									: item.status === 'PERBAIKAN'
										? 'badge-warning'
										: 'badge-secondary'}"
							>
								{item.status}
							</span>
						</td>
						<td class="px-3 py-2.5 text-right">
							<button
								type="button"
								class="inline-flex cursor-pointer items-center rounded-md px-2.5 py-1 text-xs font-semibold text-cyan-700 transition-colors hover:bg-cyan-50 hover:text-cyan-800"
								onclick={() => openModal(item)}
							>
								Edit
							</button>
						</td>
					</tr>
				{:else}
					<tr>
						<td colspan="8" class="py-8 text-center text-xs text-gray-500">
							Belum ada data pos hidrologi.
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
</div>

<!-- Modal Form Tambah / Edit Pos -->
{#if isModalOpen}
	<div
		class="modal-backdrop"
		role="dialog"
		aria-modal="true"
		aria-labelledby="modal-pos-title"
		tabindex="-1"
		onclick={(e) => e.target === e.currentTarget && closeModal()}
		onkeydown={(e) => e.key === 'Escape' && closeModal()}
	>
		<div class="modal-content">
			<div class="modal-header">
				<div>
					<h3 id="modal-pos-title">
						{selectedPos ? 'Edit Pos Hidrologi' : 'Tambah Pos Hidrologi Baru'}
					</h3>
					<p class="mb-0 text-xs text-gray-500">Parameter stasiun dan lokasi geografis pos</p>
				</div>
				<button type="button" class="btn-close" aria-label="Tutup modal" onclick={closeModal}>
					&times;
				</button>
			</div>

			<form
				method="POST"
				action="?/savePos"
				class="form-grid"
				onsubmit={() => setTimeout(closeModal, 100)}
			>
				{#if selectedPos}
					<input type="hidden" name="id" value={selectedPos.id} />
				{/if}

				<div class="grid grid-cols-3 gap-3">
					<div class="form-group col-span-1">
						<label for="kode">Kode Pos</label>
						<input
							id="kode"
							name="kode"
							type="text"
							placeholder="ARR-01"
							bind:value={kode}
							required
						/>
					</div>
					<div class="form-group col-span-2">
						<label for="nama">Nama Pos</label>
						<input
							id="nama"
							name="nama"
							type="text"
							placeholder="Pos Simpang 5"
							bind:value={nama}
							required
						/>
					</div>
				</div>

				{#if tipe === 'DUGA AIR'}
					<div class="grid grid-cols-2 gap-3 rounded-lg border border-gray-200 bg-gray-50 p-3">
						<div class="form-group">
							<label for="atabStationId">ID Pos ATAB</label>
							<input
								id="atabStationId"
								name="atabStationId"
								type="number"
								min="1"
								step="1"
								placeholder="ID dari ATAB"
								bind:value={atabStationId}
							/>
						</div>
						<div class="form-group">
							<label for="flowDirectionDegrees">Arah aliran (° dari utara)</label>
							<input
								id="flowDirectionDegrees"
								name="flowDirectionDegrees"
								type="number"
								min="0"
								max="359.999"
								step="any"
								placeholder="0–<360"
								bind:value={flowDirectionDegrees}
							/>
						</div>
						<p class="col-span-2 mb-0 text-[11px] text-gray-500">
							0° = utara, 90° = timur, 180° = selatan, 270° = barat. Arah hanya tampil pada peta jika
							ID ATAB ditautkan.
						</p>
					</div>
				{/if}

				<div class="grid grid-cols-2 gap-3">
					<div class="form-group">
						<label for="tipe">Tipe Pos</label>
						<select id="tipe" name="tipe" bind:value={tipe}>
							<option value="CH">CH (Curah Hujan)</option>
							<option value="DUGA AIR">DUGA AIR</option>
							<option value="KLIMAT">KLIMAT</option>
							<option value="CCTV">CCTV</option>
						</select>
					</div>
					<div class="form-group">
						<label for="status">Status</label>
						<select id="status" name="status" bind:value={status}>
							<option value="AKTIF">AKTIF</option>
							<option value="NON_AKTIF">NON AKTIF</option>
							<option value="PERBAIKAN">PERBAIKAN</option>
						</select>
					</div>
				</div>

				<div class="grid grid-cols-3 gap-3">
					<div class="form-group">
						<label for="lat">Latitude</label>
						<input
							id="lat"
							name="lat"
							type="number"
							step="any"
							placeholder="-3.456"
							bind:value={lat}
							required
						/>
					</div>
					<div class="form-group">
						<label for="lon">Longitude</label>
						<input
							id="lon"
							name="lon"
							type="number"
							step="any"
							placeholder="104.123"
							bind:value={lon}
							required
						/>
					</div>
					<div class="form-group">
						<label for="elevasi">Elevasi (m)</label>
						<input
							id="elevasi"
							name="elevasi"
							type="number"
							step="any"
							placeholder="125"
							bind:value={elevasi}
						/>
					</div>
				</div>

				<div class="grid grid-cols-2 gap-3">
					<div class="form-group">
						<label for="dasId">DAS</label>
						<select id="dasId" name="dasId" bind:value={dasId}>
							<option value="">-- Pilih DAS --</option>
							{#each data.refDas as d (d.id)}
								<option value={d.id.toString()}>{d.nama}</option>
							{/each}
						</select>
					</div>
					<div class="form-group">
						<label for="lembagaId">Lembaga</label>
						<select
							id="lembagaId"
							name="lembagaId"
							bind:value={lembagaId}
							disabled={!!data.userLembagaId}
						>
							<option value="">-- Pilih Lembaga --</option>
							{#each data.refLembaga as l (l.id)}
								<option value={l.id.toString()}>{l.nama}</option>
							{/each}
						</select>
						{#if data.userLembagaId}
							<input type="hidden" name="lembagaId" value={data.userLembagaId} />
						{/if}
					</div>
				</div>

				<div class="form-actions">
					<button type="button" class="btn btn-light btn-xs" onclick={closeModal}>Batal</button>
					<button type="submit" class="btn btn-primary btn-xs" disabled={!isFormValid}>
						Simpan Data Pos
					</button>
				</div>
			</form>
		</div>
	</div>
{/if}