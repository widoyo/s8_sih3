<script lang="ts">
	import type { PageData, ActionData } from './$types';
	import { enhance } from '$app/forms';
	import { ChevronLeft, ChevronRight } from '@lucide/svelte';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	let { data, form }: { data: PageData; form: ActionData } = $props();

	const posInfo = $derived(data.pos);
	const nav = $derived(data.navigation);
	const isRainStation = $derived(posInfo?.tipe === 'ARR' || posInfo?.tipe === 'AWS');
	const isWaterLevelStation = $derived(posInfo?.tipe === 'AWLR');

	type FieldType = 'hujan' | 'tma7' | 'tma12' | 'tma17';

	// State sel yang sedang diedit
	let editingCell = $state<{ dateStr: string; field: FieldType } | null>(null);
	let inputValue = $state('');
	let isSaving = $state(false);
	let formRef = $state<HTMLFormElement | null>(null);

	function formatValue(val: number | null): string {
		if (val === null || val === undefined || Number.isNaN(val)) return 'belum diisi';
		return Number(val).toFixed(1);
	}

	function startEdit(dateStr: string, field: FieldType, currentVal: number | null) {
		if (isSaving) return;
		editingCell = { dateStr, field };
		inputValue = currentVal !== null && currentVal !== undefined ? String(currentVal) : '';
	}

	function cancelEdit() {
		editingCell = null;
		inputValue = '';
	}

	function handleKeydown(e: KeyboardEvent) {
		if (e.key === 'Escape') {
			e.preventDefault();
			cancelEdit();
		} else if (e.key === 'Enter') {
			e.preventDefault();
			formRef?.requestSubmit();
		}
	}

	// Action Svelte untuk otomatis fokus & blok teks saat input muncul
	function autoFocusSelect(node: HTMLInputElement) {
		node.focus();
		node.select();
	}
</script>

<div class="mx-auto w-full max-w-5xl space-y-5 px-4 py-6">
	{#if !posInfo}
		<div class="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
			Akun Anda belum terhubung ke Pos Hidrologi yang valid. Silakan hubungi Administrator.
		</div>
	{:else}
		<!-- Header Informasi Pos -->
		<header
			class="flex flex-col justify-between gap-2 border-b border-gray-200 pb-3 sm:flex-row sm:items-center"
		>
			<div>
				<div class="mb-1 flex items-center gap-2">
					<span class="badge badge-primary">{posInfo.tipe}</span>
					{#if posInfo.kode}
						<span class="font-mono text-xs text-gray-500">{posInfo.kode}</span>
					{/if}
				</div>
				<h1 class="mb-0.5">{posInfo.nama}</h1>
				<p class="mb-0 text-sm text-gray-500">
					{[posInfo.sungai, posInfo.kabupaten].filter(Boolean).join(' • ') ||
						'Klik angka pada tabel untuk mengisi / mengubah nilai'}
				</p>
			</div>
		</header>

		{#if form?.message}
			<div class="rounded-md border border-red-200 bg-red-50 p-2.5 text-xs text-red-700">
				{form.message}
			</div>
		{/if}

		<!-- Navigasi Bulan (< Bulan Sebelum | Bulan & Tahun | Bulan Sesudah >) -->
		<!-- Navigasi Bulan Sticky -->
		<div
			class="sticky top-14 z-20 flex items-center justify-between rounded-lg border border-gray-200 bg-white px-4 py-2.5 shadow-sm"
		>
			<a
				href={`${resolve('/m')}?month=${nav.prevMonthParam}`}
				class="btn btn-light btn-sm gap-1"
				title="Bulan Sebelumnya"
			>
				<ChevronLeft class="size-4" />
				<span class="hidden sm:inline">Bulan Sebelum</span>
			</a>

			<span class="text-base font-bold text-gray-900">{nav.monthLabel}</span>

			{#if nav.nextMonthParam}
				<a
					href={`${resolve('/m')}?month=${nav.nextMonthParam}`}
					class="btn btn-light btn-sm gap-1"
					title="Bulan Sesudahnya"
				>
					<span class="hidden sm:inline">Bulan Sesudah</span>
					<ChevronRight class="size-4" />
				</a>
			{:else}
				<button
					type="button"
					class="btn btn-light btn-sm cursor-not-allowed gap-1 opacity-50"
					disabled
				>
					<span class="hidden sm:inline">Bulan Sesudah</span>
					<ChevronRight class="size-4" />
				</button>
			{/if}
		</div>
		<!-- Tabel Data Harian dengan Inline Input -->
		<div class="w-full rounded-lg border border-gray-200 bg-white shadow-xs">
			<table class="table-striped table-hover table">
				<thead class="sticky top-26 z-10 bg-gray-100 shadow-[0_1px_0_0_#e5e7eb]">
					<tr>
						{#if isRainStation}
							<th>Tanggal Pencatatan</th>
							<th class="text-right">Hujan ({posInfo.unit || 'mm'})</th>
						{:else if isWaterLevelStation}
							<th>Tanggal</th>
							<th class="text-right">TMA 7</th>
							<th class="text-right">TMA 12</th>
							<th class="text-right">TMA 17</th>
						{:else}
							<th class="text-right">Nilai ({posInfo.unit || '-'})</th>
						{/if}
					</tr>
				</thead>
				<tbody>
					{#each data.rows as row (row.dateStr)}
						<tr>
							<td
								class="font-medium whitespace-nowrap {row.isMinggu
									? 'text-red-600'
									: 'text-gray-800'}"
							>
								<span class="text-xl font-bold tabular-nums">{row.tanggal}</span>
								<span class="ml-1">{row.hari}</span>
							</td>

							{#if isRainStation}
								{@const isEditing =
									editingCell?.dateStr === row.dateStr && editingCell?.field === 'hujan'}
								<td class="text-right font-mono">
									{#if isEditing}
										<form
											bind:this={formRef}
											method="POST"
											action="?/saveInline"
											class="inline-block"
											use:enhance={() => {
												isSaving = true;
												return async ({ result, update }) => {
													isSaving = false;
													if (result.type === 'success') {
														editingCell = null;
													}
													await update();
												};
											}}
										>
											<input type="hidden" name="dateStr" value={row.dateStr} />
											<input type="hidden" name="field" value="hujan" />
											<input
												use:autoFocusSelect
												type="number"
												step="any"
												name="value"
												bind:value={inputValue}
												onkeydown={handleKeydown}
												onblur={cancelEdit}
												disabled={isSaving}
												class="w-16 border-b-2 border-blue-600 bg-white px-1 py-0 text-right font-mono text-sm focus:outline-none"
											/>
										</form>
									{:else}
										<button
											type="button"
											onclick={() => startEdit(row.dateStr, 'hujan', row.hujan)}
											class="inline-block min-w-12 cursor-pointer rounded px-1 text-right hover:bg-blue-100/70 {row.hujan !==
											null
												? 'font-semibold text-gray-900'
												: 'text-gray-400'}"
											title="Klik untuk isi/ubah (Enter simpan, Esc batal)"
										>
											{formatValue(row.hujan)}
										</button>
									{/if}
								</td>
							{:else if isWaterLevelStation}
								{#each ['tma7', 'tma12', 'tma17'] as const as fieldKey (fieldKey)}
									{@const cellVal = row[fieldKey]}
									{@const isEditing =
										editingCell?.dateStr === row.dateStr && editingCell?.field === fieldKey}
									<td class="text-right font-mono">
										{#if isEditing}
											<form
												bind:this={formRef}
												method="POST"
												action="?/saveInline"
												class="inline-block"
												use:enhance={() => {
													isSaving = true;
													return async ({ result, update }) => {
														isSaving = false;
														if (result.type === 'success') {
															editingCell = null;
														}
														await update();
													};
												}}
											>
												<input type="hidden" name="dateStr" value={row.dateStr} />
												<input type="hidden" name="field" value={fieldKey} />
												<input
													use:autoFocusSelect
													type="number"
													step="any"
													name="value"
													bind:value={inputValue}
													onkeydown={handleKeydown}
													onblur={cancelEdit}
													disabled={isSaving}
													class="w-16 border-b-2 border-blue-600 bg-white px-1 py-0 text-right font-mono text-sm focus:outline-none"
												/>
											</form>
										{:else}
											<button
												type="button"
												onclick={() => startEdit(row.dateStr, fieldKey, cellVal)}
												class="inline-block min-w-12 cursor-pointer rounded px-1 text-right hover:bg-blue-100/70 {cellVal !==
												null
													? 'text-gray-900'
													: 'text-gray-400'}"
												title="Klik untuk isi/ubah (Enter simpan, Esc batal)"
											>
												{formatValue(cellVal)}
											</button>
										{/if}
									</td>
								{/each}
							{:else}
								<td class="text-right font-mono text-gray-400">-</td>
							{/if}
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	{/if}
</div>
