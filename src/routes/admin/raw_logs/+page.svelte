<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import type { PageData } from './$types';
	import type { RawLogRow } from './+page.server';

	let { data }: { data: PageData } = $props();

	let vendorFilter = $derived(data.filters.vendor);
	let deviceFilter = $derived(data.filters.device);
	let startFilter = $derived(data.filters.start);
	let endFilter = $derived(data.filters.end);
	let statusFilter = $derived(data.filters.status);
	let expandedId = $state<string | null>(null);

	// Sinkronkan state lokal saat URL berubah (misal tombol Reset / Pintasan)
	$effect(() => {
		vendorFilter = data.filters.vendor;
		deviceFilter = data.filters.device;
		startFilter = data.filters.start;
		endFilter = data.filters.end;
		statusFilter = data.filters.status;
	});

	const filteredDevices = $derived(
		vendorFilter
			? data.deviceOptions.filter((d) => d.vendorCode === vendorFilter)
			: data.deviceOptions
	);

	const deviceMetaMap = $derived(
		new Map(data.deviceOptions.map((d) => [`${d.vendorCode}:${d.deviceId}`, d]))
	);

	function toWibInput(date: Date): string {
		const wib = new Date(date.getTime() + 7 * 60 * 60 * 1000);
		const yyyy = wib.getUTCFullYear();
		const mm = String(wib.getUTCMonth() + 1).padStart(2, '0');
		const dd = String(wib.getUTCDate()).padStart(2, '0');
		const hh = String(wib.getUTCHours()).padStart(2, '0');
		const min = String(wib.getUTCMinutes()).padStart(2, '0');
		return `${yyyy}-${mm}-${dd}T${hh}:${min}`;
	}

	function formatWibFull(iso: string | null): string {
		if (!iso) return '-';
		const d = new Date(iso);
		return new Intl.DateTimeFormat('id-ID', {
			timeZone: 'Asia/Jakarta',
			year: 'numeric',
			month: '2-digit',
			day: '2-digit',
			hour: '2-digit',
			minute: '2-digit',
			second: '2-digit',
			hour12: false
		}).format(d);
	}

	function applyFilters(e?: SubmitEvent) {
		e?.preventDefault();
		const params = new URLSearchParams();
		if (vendorFilter) params.set('vendor', vendorFilter);
		if (deviceFilter.trim()) params.set('device', deviceFilter.trim());
		if (startFilter) params.set('start', startFilter);
		if (endFilter) params.set('end', endFilter);
		if (statusFilter && statusFilter !== 'all') params.set('status', statusFilter);
		goto(`?${params.toString()}`, { keepFocus: true });
	}

	function applyQuickRange(hoursBack: number) {
		const now = new Date();
		const start = new Date(now.getTime() - hoursBack * 60 * 60 * 1000);
		startFilter = toWibInput(start);
		endFilter = toWibInput(now);
		applyFilters();
	}

	function applyHydroDayToday() {
		// Hari hidrologi aktif mulai 07:00 WIB
		const wibNow = new Date(Date.now() + 7 * 60 * 60 * 1000);
		if (wibNow.getUTCHours() < 7) {
			wibNow.setUTCDate(wibNow.getUTCDate() - 1);
		}
		const yyyy = wibNow.getUTCFullYear();
		const mm = String(wibNow.getUTCMonth() + 1).padStart(2, '0');
		const dd = String(wibNow.getUTCDate()).padStart(2, '0');

		const nextDay = new Date(Date.UTC(yyyy, wibNow.getUTCMonth(), wibNow.getUTCDate() + 1));
		const nY = nextDay.getUTCFullYear();
		const nM = String(nextDay.getUTCMonth() + 1).padStart(2, '0');
		const nD = String(nextDay.getUTCDate()).padStart(2, '0');

		startFilter = `${yyyy}-${mm}-${dd}T07:00`;
		endFilter = `${nY}-${nM}-${nD}T07:00`;
		applyFilters();
	}

	function buildNextPageUrl(): string {
		const params = new URLSearchParams(page.url.searchParams);
		if (data.nextCursor) {
			params.set('ct', data.nextCursor.ct);
			params.set('cid', data.nextCursor.cid);
		}
		return `?${params.toString()}`;
	}

	function buildResetPaginationUrl(): string {
		const params = new URLSearchParams(page.url.searchParams);
		params.delete('ct');
		params.delete('cid');
		return `?${params.toString()}`;
	}

	/** Ringkasan terbaca manusia dari payload Prinus / BTech */
	function summarizePayload(row: RawLogRow): {
		samplingWib: string;
		summary: string;
		isCsv: boolean;
		cols: string[];
	} {
		const v = row.vendorCode.toLowerCase();
		const p = row.payload ?? {};

		if (v === 'btech' && typeof p.raw_text === 'string') {
			const cols = p.raw_text.trim().split(',').map((c: string) => c.trim());
			return {
				samplingWib: cols[0] ?? '-',
				summary: p.raw_text.trim(),
				isCsv: true,
				cols
			};
		}

		if (v === 'prinus') {
			const samplingWib = p.sampling
				? formatWibFull(new Date(Number(p.sampling) * 1000).toISOString())
				: '-';
			const parts: string[] = [];
			if (p.tick != null) parts.push(`tick=${p.tick} (×${p.tipping_factor ?? 0.2})`);
			if (p.tick24 != null) parts.push(`tick24=${p.tick24}`);
			if (p.distance != null) parts.push(`dist=${p.distance} / H=${p.sensor_height ?? '-'}`);
			if (p.battery != null) parts.push(`batt=${p.battery}V`);
			if (p.signal_quality != null) parts.push(`csq=${p.signal_quality}`);
			return {
				samplingWib,
				summary: parts.length > 0 ? parts.join(' | ') : JSON.stringify(p),
				isCsv: false,
				cols: []
			};
		}

		return {
			samplingWib: '-',
			summary: JSON.stringify(p),
			isCsv: false,
			cols: []
		};
	}
</script>

<svelte:head>
	<title>Telusur Raw Logs | SIHKA Sumatera 8</title>
</svelte:head>

<main class="container pt-9 pb-12">
	<header class="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-gray-200">
		<div>
			<h1 class="mb-0.5">Telusur Raw Logs</h1>
			<p class="text-sm text-gray-500 mb-0">
				Inspeksi paket telemetri mentah (<code class="text-xs">vendor.raw_logs</code>) dalam waktu WIB
			</p>
		</div>
		<div class="flex flex-wrap items-center gap-1.5">
			<span class="text-xs text-gray-500 mr-1">Pintasan WIB:</span>
			<button type="button" class="btn btn-xs btn-light" onclick={() => applyQuickRange(1)}>
				1 Jam
			</button>
			<button type="button" class="btn btn-xs btn-light" onclick={() => applyQuickRange(6)}>
				6 Jam
			</button>
			<button type="button" class="btn btn-xs btn-light" onclick={() => applyQuickRange(24)}>
				24 Jam
			</button>
			<button type="button" class="btn btn-xs btn-light" onclick={applyHydroDayToday}>
				Hari Hidrologi (07–07)
			</button>
		</div>
	</header>

	<!-- Form Filter -->
	<form
		onsubmit={applyFilters}
		class="mt-4 p-4 bg-gray-50 rounded-lg border border-gray-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end"
	>
		<div class="form-group lg:col-span-2 mb-0">
			<label for="f-vendor">Vendor</label>
			<select
				id="f-vendor"
				bind:value={vendorFilter}
				onchange={() => {
					deviceFilter = '';
				}}
			>
				<option value="">Semua Vendor</option>
				{#each data.vendorList as v (v.kode)}
					<option value={v.kode?.toLowerCase()}>{v.nama} ({v.kode})</option>
				{/each}
			</select>
		</div>

		<div class="form-group lg:col-span-3 mb-0">
			<label for="f-device">Device ID / Pos</label>
			<input
				id="f-device"
				type="text"
				list="device-options-list"
				placeholder="Ketik atau pilih device..."
				class="font-mono"
				bind:value={deviceFilter}
			/>
			<datalist id="device-options-list">
				{#each filteredDevices as dev (`${dev.vendorCode}:${dev.deviceId}`)}
					<option value={dev.deviceId}>{dev.label}</option>
				{/each}
			</datalist>
		</div>

		<div class="form-group lg:col-span-2 mb-0">
			<label for="f-start">Dari (WIB)</label>
			<input id="f-start" type="datetime-local" bind:value={startFilter} />
		</div>

		<div class="form-group lg:col-span-2 mb-0">
			<label for="f-end">Sampai (WIB)</label>
			<input id="f-end" type="datetime-local" bind:value={endFilter} />
		</div>

		<div class="form-group lg:col-span-1 mb-0">
			<label for="f-status">Proses</label>
			<select id="f-status" bind:value={statusFilter}>
				<option value="all">Semua</option>
				<option value="processed">Sudah</option>
				<option value="pending">Belum</option>
			</select>
		</div>

		<div class="lg:col-span-2 flex items-center gap-2">
			<button type="submit" class="btn btn-primary btn-sm flex-1">Tampilkan</button>
			<a href="/admin/raw_logs" class="btn btn-light btn-sm">Reset</a>
		</div>
	</form>

	<!-- Info Halaman & Navigasi Keyset -->
	<div class="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-gray-600">
		<div>
			Menampilkan <strong>{data.logs.length}</strong> baris log (urut terbaru ke lama)
			{#if data.filters.isPaginated}
				<span class="ml-2 badge badge-warning">Halaman Lanjutan</span>
			{/if}
		</div>
		<div class="flex items-center gap-2">
			{#if data.filters.isPaginated}
				<a href={buildResetPaginationUrl()} class="btn btn-xs btn-light">&laquo; Kembali ke Terbaru</a>
			{/if}
			{#if data.hasMore && data.nextCursor}
				<a href={buildNextPageUrl()} class="btn btn-xs btn-outline-primary">
					Muat Lebih Lama &raquo;
				</a>
			{/if}
		</div>
	</div>

	<!-- Tabel Raw Logs -->
<div class="mt-2 bg-white rounded-lg border border-gray-200 shadow-xs overflow-x-clip">
		<table class="table table-striped w-full">
			<thead class="sticky top-0 z-10 bg-gray-100 shadow-xs">
				<tr>
					<th class="bg-gray-100 w-44">Terima (WIB)</th>
					<th class="bg-gray-100 w-44">Vendor / Device</th>
					<th class="bg-gray-100 w-44">Sampling (WIB)</th>
					<th class="bg-gray-100">Isi Payload / Raw Text</th>
					<th class="bg-gray-100 w-24">Proses</th>
					<th class="bg-gray-100 w-16 text-right">JSON</th>
				</tr>
			</thead>
			<tbody>
				{#each data.logs as row (row.id)}
					{@const parsed = summarizePayload(row)}
					{@const meta = deviceMetaMap.get(
						`${row.vendorCode.toLowerCase()}:${row.vendorDeviceId ?? ''}`
					)}
					<tr>
						<td class="font-mono text-xs whitespace-nowrap text-gray-700">
							{formatWibFull(row.receivedAt)}
						</td>
						<td>
							<div class="flex items-center gap-1.5">
								<span class="badge badge-secondary font-mono uppercase">{row.vendorCode}</span>
								<span class="font-mono text-xs font-semibold">{row.vendorDeviceId ?? '-'}</span>
							</div>
							{#if meta?.posName}
								<div class="text-xs text-gray-500 mt-0.5">
									{meta.posName}
									{#if meta.tipe}
										<span class="font-mono text-[11px] text-blue-700">({meta.tipe})</span>
									{/if}
								</div>
							{/if}
						</td>
						<td class="font-mono text-xs whitespace-nowrap text-gray-700">
							{parsed.samplingWib}
						</td>
						<td class="font-mono text-xs break-all">
							{#if parsed.isCsv}
								<div class="flex flex-wrap gap-1">
									{#each parsed.cols as col, idx (idx)}
										{@const isTargetCol = meta?.valueColIndex === idx}
										<span
											class="px-1.5 py-0.5 rounded border {isTargetCol
												? 'bg-amber-100 border-amber-400 text-amber-950 font-bold'
												: 'bg-gray-50 border-gray-200 text-gray-700'}"
											title={isTargetCol ? `Kolom nilai utama (index ${idx})` : `Index [${idx}]`}
										>
											<span class="text-[10px] text-gray-400 mr-0.5">[{idx}]</span>{col}
										</span>
									{/each}
								</div>
							{:else}
								<span class="text-gray-800">{parsed.summary}</span>
							{/if}
						</td>
						<td>
							{#if row.processedAt}
								<span
									class="badge badge-success"
									title={`Diproses: ${formatWibFull(row.processedAt)} WIB`}
								>
									Sudah
								</span>
							{:else}
								<span class="badge badge-warning">Belum</span>
							{/if}
						</td>
						<td class="text-right">
							<button
								type="button"
								class="btn btn-xs btn-light"
								onclick={() => (expandedId = expandedId === row.id ? null : row.id)}
							>
								{expandedId === row.id ? 'Tutup' : 'Detail'}
							</button>
						</td>
					</tr>

					{#if expandedId === row.id}
						<tr class="bg-slate-900 text-slate-100">
							<td colspan="6" class="p-4">
								<div class="flex items-center justify-between text-xs text-slate-400 mb-2">
									<span>ID: <code class="text-slate-200">{row.id}</code></span>
									<span>
										Processed At:
										<code class="text-slate-200">{formatWibFull(row.processedAt)} WIB</code>
									</span>
								</div>
								<pre class="text-xs font-mono overflow-x-auto m-0 leading-relaxed">{JSON.stringify(
										row.payload,
										null,
										2
									)}</pre>
							</td>
						</tr>
					{/if}
				{:else}
					<tr>
						<td colspan="6" class="text-center py-10 text-gray-400">
							Tidak ada raw logs ditemukan untuk filter dan rentang waktu ini.
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>

	{#if data.hasMore && data.nextCursor}
		<div class="mt-4 flex justify-end">
			<a href={buildNextPageUrl()} class="btn btn-sm btn-outline-primary">
				Muat 50 Log Lebih Lama &raquo;
			</a>
		</div>
	{/if}
</main>