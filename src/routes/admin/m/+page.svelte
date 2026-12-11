<script lang="ts">
	import { enhance } from '$app/forms';
	import type { ActionData, PageData } from './$types';
	import type { ManualStationRow } from './+page.server';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	let onlyAnomalies = $state(false);
	let editingKey = $state<string | null>(null); // format: "rain:12" atau "tma07:12"
	let editValue = $state('');

	type DiffStatus = {
		label: string;
		badgeClass: string;
		deltaText: string;
		isAlert: boolean;
	};

	function evalRainDiff(manual: number | null, logger: number | null): DiffStatus {
		if (manual == null && logger == null) {
			return { label: 'Kosong', badgeClass: 'badge-secondary', deltaText: '-', isAlert: false };
		}
		if (manual == null || logger == null) {
			return { label: 'Belum Lengkap', badgeClass: 'badge-warning', deltaText: '-', isAlert: false };
		}
		const delta = logger - manual;
		const absDelta = Math.abs(delta);
		const sign = delta > 0 ? '+' : '';
		const deltaText = `${sign}${delta.toFixed(1)} mm`;

		// Kasus ekstrem: salah satu 0 sementara lainnya >= 5 mm (corong tersumbat / double-tip)
		if ((manual === 0 && logger >= 5) || (logger === 0 && manual >= 5)) {
			return { label: 'Perlu Cek', badgeClass: 'badge-danger', deltaText, isAlert: true };
		}

		const base = Math.max(manual, logger, 1);
		const pct = (absDelta / base) * 100;

		if (absDelta <= 2.0 || pct <= 15) {
			return { label: 'Selaras', badgeClass: 'badge-success', deltaText, isAlert: false };
		}
		return { label: 'Perlu Cek', badgeClass: 'badge-danger', deltaText, isAlert: true };
	}

	function evalTmaDiff(row: ManualStationRow): DiffStatus {
		const pairs: [number | null, number | null][] = [
			[row.manualTma07, row.loggerTma07],
			[row.manualTma12, row.loggerTma12],
			[row.manualTma17, row.loggerTma17]
		];

		const validPairs = pairs.filter(
			(p): p is [number, number] => p[0] != null && p[1] != null
		);

		if (validPairs.length === 0) {
			const hasAny = pairs.some(([m, l]) => m != null || l != null);
			return {
				label: hasAny ? 'Belum Lengkap' : 'Kosong',
				badgeClass: hasAny ? 'badge-warning' : 'badge-secondary',
				deltaText: '-',
				isAlert: false
			};
		}

		// Ambil selisih terbesar dari 3 waktu pengamatan
		let worstDelta = 0;
		for (const [m, l] of validPairs) {
			const d = l - m;
			if (Math.abs(d) > Math.abs(worstDelta)) worstDelta = d;
		}

		const sign = worstDelta > 0 ? '+' : '';
		const deltaText = `${sign}${worstDelta.toFixed(1)} cm`;

		if (Math.abs(worstDelta) <= 3.0) {
			return { label: 'Selaras', badgeClass: 'badge-success', deltaText, isAlert: false };
		}
		return { label: 'Perlu Cek', badgeClass: 'badge-danger', deltaText, isAlert: true };
	}

	function hasManualEntry(row: ManualStationRow): boolean {
		if (row.tipe === 'AWLR') {
			return row.manualTma07 != null || row.manualTma12 != null || row.manualTma17 != null;
		}
		return row.manualRain != null;
	}

	// Kelompokkan per tipe (ARR, AWLR, AWS), urut alfabetis dengan yang sudah terisi di bagian bawah
	const groupedSections = $derived.by(() => {
		const order: ('ARR' | 'AWLR' | 'AWS')[] = ['ARR', 'AWLR', 'AWS'];
		return order
			.map((tipe) => {
				const list = data.stations
					.filter((s) => s.tipe === tipe)
					.filter((s) => {
						if (!onlyAnomalies) return true;
						const status =
							tipe === 'AWLR' ? evalTmaDiff(s) : evalRainDiff(s.manualRain, s.loggerRain);
						return status.isAlert;
					})
					.sort((a, b) => {
						const aFilled = hasManualEntry(a) ? 1 : 0;
						const bFilled = hasManualEntry(b) ? 1 : 0;
						if (aFilled !== bFilled) return aFilled - bFilled;
						return a.nama.localeCompare(b.nama, 'id');
					});
				return { tipe, items: list };
			})
			.filter((g) => g.items.length > 0);
	});

	const anomalyCount = $derived(
		data.stations.filter((s) => {
			const st = s.tipe === 'AWLR' ? evalTmaDiff(s) : evalRainDiff(s.manualRain, s.loggerRain);
			return st.isAlert;
		}).length
	);

	function startEdit(key: string, currentVal: number | null) {
		editingKey = key;
		editValue = currentVal != null ? String(currentVal) : '';
	}

	function cancelEdit() {
		editingKey = null;
		editValue = '';
	}

	function handleKeydown(e: KeyboardEvent) {
		if (e.key === 'Escape') {
			e.preventDefault();
			cancelEdit();
		} else if (e.key === 'Enter') {
			e.preventDefault();
			(e.currentTarget as HTMLInputElement).form?.requestSubmit();
		}
	}

	function autofocus(node: HTMLInputElement) {
		node.focus();
		node.select();
	}

	function formatNum(val: number | null, unit = ''): string {
		if (val == null) return '-';
		return `${val.toFixed(1)}${unit}`;
	}

	function buildRawLogUrl(row: ManualStationRow): string {
		if (!row.vendorCode || !row.deviceId) return '/admin/raw_logs';
		const start = row.tipe === 'AWLR' ? data.nav.awlrLogStart : data.nav.hydroLogStart;
		const end = row.tipe === 'AWLR' ? data.nav.awlrLogEnd : data.nav.hydroLogEnd;
		const params = new URLSearchParams({
			vendor: row.vendorCode,
			device: row.deviceId,
			start,
			end
		});
		return `/admin/raw_logs?${params.toString()}`;
	}
</script>

<svelte:head>
	<title>Pemantauan & Validasi Manual | SIHKA Sumatera 8</title>
</svelte:head>

<main class="container pt-9 pb-12">
	<header class="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-gray-200">
		<div>
			<h1 class="mb-0.5">Data Manual &amp; Verifikasi Logger</h1>
			<p class="text-sm text-gray-500 mb-0">
				ARR/AWS: akumulasi hari hidrologi <code class="text-xs">{data.nav.hydroDate}</code>
				(07:00 WIB &ndash; {data.nav.displayDate} 07:00 WIB)
			</p>
		</div>

		<div class="flex flex-wrap items-center gap-2">
			<button
				type="button"
				class="btn btn-sm {onlyAnomalies ? 'btn-danger' : 'btn-outline-danger'}"
				onclick={() => (onlyAnomalies = !onlyAnomalies)}
			>
				Perlu Cek ({anomalyCount})
			</button>

			<div class="flex items-center rounded-md border border-gray-300 bg-white overflow-hidden">
				<a
					href={`?date=${data.nav.prevDate}`}
					class="px-3 py-1.5 text-sm hover:bg-gray-100 border-r border-gray-200"
					title="Hari sebelumnya"
				>
					&laquo;
				</a>
				<span
					class="px-3.5 py-1.5 font-mono text-sm font-semibold {data.nav.isToday
						? 'bg-sky-100 text-sky-900'
						: 'text-gray-800'}"
				>
					{data.nav.displayDate}
				</span>
				<a
					href={`?date=${data.nav.nextDate}`}
					class="px-3 py-1.5 text-sm hover:bg-gray-100 border-l border-gray-200"
					title="Hari berikutnya"
				>
					&raquo;
				</a>
			</div>
		</div>
	</header>

	{#if form?.message}
		<div class="mt-4 px-4 py-2.5 rounded-md text-sm bg-red-50 text-red-800 border border-red-200">
			{form.message}
		</div>
	{/if}

	{#each groupedSections as section (section.tipe)}
		<section class="mt-6">
			<div class="flex items-center justify-between mb-2">
				<h2 class="text-base font-semibold mb-0">
					Pos {section.tipe}
					<span class="text-xs font-normal text-gray-500 ml-1">({section.items.length} pos)</span>
				</h2>
				<span class="text-xs text-gray-400">Klik nilai manual untuk mengubah (Enter simpan, Esc batal)</span>
			</div>

			<div class="bg-white rounded-lg border border-gray-200 shadow-xs overflow-x-clip">
				{#if section.tipe !== 'AWLR'}
					<!-- TABEL ARR / AWS -->
					<table class="table table-striped w-full">
						<thead class="sticky top-0 z-10 bg-gray-100 shadow-xs">
							<tr>
								<th class="bg-gray-100 w-10">No</th>
								<th class="bg-gray-100">Nama Pos</th>
								<th class="bg-gray-100 text-right w-36">Manual (mm)</th>
								<th class="bg-gray-100 text-right w-36">Logger (mm)</th>
								<th class="bg-gray-100 text-right w-32">Selisih (&Delta;)</th>
								<th class="bg-gray-100 w-32">Validasi</th>
								<th class="bg-gray-100 w-20 text-right">Log</th>
							</tr>
						</thead>
						<tbody>
							{#each section.items as row, i (row.posId)}
								{@const diff = evalRainDiff(row.manualRain, row.loggerRain)}
								{@const key = `rain:${row.posId}`}
								<tr class={diff.isAlert ? 'bg-red-50/40' : ''}>
									<td class="text-xs text-gray-500">{i + 1}</td>
									<td>
										<div class="font-medium text-sm">{row.nama}</div>
										{#if row.deviceId}
											<div class="text-[11px] font-mono text-gray-400">
												{row.vendorCode}:{row.deviceId}
											</div>
										{/if}
									</td>

									<!-- Input Manual Inline -->
									<td class="text-right font-mono text-sm">
										{#if editingKey === key}
											<form
												method="POST"
												action="?/saveRain"
												use:enhance={() => {
													return async ({ update }) => {
														await update();
														cancelEdit();
													};
												}}
												class="inline-block"
											>
												<input type="hidden" name="posId" value={row.posId} />
												<input type="hidden" name="displayDate" value={data.nav.displayDate} />
												<input
													type="text"
													inputmode="decimal"
													name="rainfall"
													bind:value={editValue}
													use:autofocus
													onkeydown={handleKeydown}
													onblur={cancelEdit}
													class="w-20 text-right font-mono text-sm px-1.5 py-0.5 border border-sky-500 rounded bg-white"
												/>
											</form>
										{:else}
											<button
												type="button"
												onclick={() => startEdit(key, row.manualRain)}
												class="px-2 py-0.5 rounded hover:bg-sky-50 hover:text-sky-700 cursor-pointer font-semibold {row.manualRain ==
												null
													? 'text-gray-400 italic font-normal'
													: 'text-gray-900'}"
											>
												{formatNum(row.manualRain)}
											</button>
										{/if}
									</td>

									<!-- Nilai Logger -->
									<td
										class="text-right font-mono text-sm text-gray-700 tabular-nums"
										title={`${row.loggerRainSamples} sampel dalam 24 jam hidrologi`}
									>
										{formatNum(row.loggerRain)}
									</td>

									<!-- Selisih -->
									<td
										class="text-right font-mono text-xs tabular-nums {diff.isAlert
											? 'text-red-700 font-bold'
											: 'text-gray-600'}"
									>
										{diff.deltaText}
									</td>

									<!-- Badge Validasi -->
									<td>
										<span class="badge {diff.badgeClass}">{diff.label}</span>
									</td>

									<!-- Tautan Telusur Raw Logs -->
									<td class="text-right">
										{#if row.deviceId}
											<a href={buildRawLogUrl(row)} class="btn btn-xs btn-light">Log</a>
										{:else}
											<span class="text-xs text-gray-300">-</span>
										{/if}
									</td>
								</tr>
							{/each}
						</tbody>
					</table>
				{:else}
					<!-- TABEL AWLR (07:00, 12:00, 17:00 WIB) -->
					<table class="table table-striped w-full">
						<thead class="sticky top-1 z-10 bg-gray-100 shadow-xs">
							<tr>
								<th class="bg-gray-100 w-10">No</th>
								<th class="bg-gray-100">Nama Pos</th>
								<th class="bg-gray-100 text-right">07:00 (Man / Log)</th>
								<th class="bg-gray-100 text-right">12:00 (Man / Log)</th>
								<th class="bg-gray-100 text-right">17:00 (Man / Log)</th>
								<th class="bg-gray-100 text-right w-28">&Delta; Maks</th>
								<th class="bg-gray-100 w-32">Validasi</th>
								<th class="bg-gray-100 w-20 text-right">Log</th>
							</tr>
						</thead>
						<tbody>
							{#each section.items as row, i (row.posId)}
								{@const diff = evalTmaDiff(row)}
								{@const slots = [
									{ id: '07', man: row.manualTma07, log: row.loggerTma07 },
									{ id: '12', man: row.manualTma12, log: row.loggerTma12 },
									{ id: '17', man: row.manualTma17, log: row.loggerTma17 }
								]}
								<tr class={diff.isAlert ? 'bg-red-50/40' : ''}>
									<td class="text-xs text-gray-500">{i + 1}</td>
									<td>
										<div class="font-medium text-sm">{row.nama}</div>
										{#if row.deviceId}
											<div class="text-[11px] font-mono text-gray-400">
												{row.vendorCode}:{row.deviceId}
											</div>
										{/if}
									</td>

									{#each slots as s (s.id)}
										{@const key = `tma${s.id}:${row.posId}`}
										<td class="text-right font-mono text-xs whitespace-nowrap">
											{#if editingKey === key}
												<form
													method="POST"
													action="?/saveTma"
													use:enhance={() => {
														return async ({ update }) => {
															await update();
															cancelEdit();
														};
													}}
													class="inline-block"
												>
													<input type="hidden" name="posId" value={row.posId} />
													<input type="hidden" name="displayDate" value={data.nav.displayDate} />
													<input type="hidden" name="slot" value={s.id} />
													<input
														type="text"
														inputmode="decimal"
														name="value"
														bind:value={editValue}
														use:autofocus
														onkeydown={handleKeydown}
														onblur={cancelEdit}
														class="w-16 text-right font-mono text-xs px-1 py-0.5 border border-sky-500 rounded bg-white"
													/>
												</form>
											{:else}
												<button
													type="button"
													onclick={() => startEdit(key, s.man)}
													class="px-1.5 py-0.5 rounded hover:bg-sky-50 hover:text-sky-700 cursor-pointer font-semibold {s.man ==
													null
														? 'text-gray-400 italic font-normal'
														: 'text-gray-900'}"
												>
													{formatNum(s.man)}
												</button>
											{/if}
											<span class="text-gray-400 mx-0.5">/</span>
											<span class="text-gray-600">{formatNum(s.log)}</span>
										</td>
									{/each}

									<td
										class="text-right font-mono text-xs tabular-nums {diff.isAlert
											? 'text-red-700 font-bold'
											: 'text-gray-600'}"
									>
										{diff.deltaText}
									</td>

									<td>
										<span class="badge {diff.badgeClass}">{diff.label}</span>
									</td>

									<td class="text-right">
										{#if row.deviceId}
											<a href={buildRawLogUrl(row)} class="btn btn-xs btn-light">Log</a>
										{:else}
											<span class="text-xs text-gray-300">-</span>
										{/if}
									</td>
								</tr>
							{/each}
						</tbody>
					</table>
				{/if}
			</div>
		</section>
	{:else}
		<div class="mt-8 text-center py-12 bg-white rounded-lg border border-gray-200 text-gray-400">
			Tidak ada pos yang sesuai dengan filter saat ini.
		</div>
	{/each}
</main>