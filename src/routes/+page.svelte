<script lang="ts">
	import { ChevronRight, ChevronDown, ChevronUp, TriangleAlert } from '@lucide/svelte';
	import CatMap from '$lib/components/map/CatMap.svelte';
	import StationCard from '$lib/components/StationCard.svelte';
	import type { PrakiraanItem } from '../api/prakiraan/+server';
	import MapContainer from '$lib/components/map/MapContainer.svelte';

	interface PageData {
		prakiraanData: { updated_at: string | null; items: PrakiraanItem[] };
		beritaGabungan: any[];
		peringatanIklim: any[];
		groupedStations: { arr: any[]; awlr: any[]; aws: any[] };
		hydroStats: { total: number; normal: number; warning: number; anomali: number; maintenance: number };
	}

	let { data }: { data: PageData } = $props();

	const prakiraanItems = $derived(data.prakiraanData?.items || []);
	const berita = $derived(data.beritaGabungan || []);
	const groupedStations = $derived(data.groupedStations || { arr: [], awlr: [], aws: [] });
	const hydroStats = $derived(data.hydroStats || { total: 0, normal: 0, warning: 0, anomali: 0, maintenance: 0 });

	const lastUpdated = $derived(
		data.prakiraanData?.updated_at
			? new Date(data.prakiraanData.updated_at).toLocaleString('id-ID', {
					day: 'numeric',
					month: 'short',
					year: 'numeric',
					hour: '2-digit',
					minute: '2-digit'
				})
			: '-'
	);

	const formatBeritaDate = (date?: string) => {
		if (!date) return '';
		const d = new Date(date);
		return Number.isNaN(d.getTime())
			? date
			: d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta' });
	};

	const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

	let activeHydroTab = $state<'all' | 'arr' | 'awlr' | 'aws'>('all');

	const hydroSections = $derived([
		{ key: 'arr' as const, title: '🌧️ Pos Hujan (ARR)', data: groupedStations.arr },
		{ key: 'awlr' as const, title: '🌊 Pos Duga Air (AWLR)', data: groupedStations.awlr },
		{ key: 'aws' as const, title: '🌤️ Pos AWS', data: groupedStations.aws }
	]);

	const statusBadges = $derived([
		{ label: 'Normal', count: hydroStats.normal, cls: 'border-emerald-200 bg-emerald-50 text-emerald-700', dot: 'bg-emerald-500' },
		{ label: 'Waspada', count: hydroStats.warning, cls: 'border-amber-200 bg-amber-50 text-amber-700', dot: 'bg-amber-500' },
		{ label: 'Anomali', count: hydroStats.anomali, cls: 'border-red-200 bg-red-50 text-red-700', dot: 'bg-red-500' }
	]);
</script>

<svelte:head>
	<title>SIH3 MSBL</title>
</svelte:head>

<!-- Hero / Intro Section -->
<section
	id="top"
	class="relative flex min-h-[55vh] flex-col items-center justify-center overflow-hidden px-4 py-24 text-center md:min-h-[60vh] md:py-32"
	style="background: linear-gradient(180deg, #0F2A56 0%, #0F2A56 45%, #fff 100%);"
>
	<div
		aria-hidden="true"
		class="pointer-events-none absolute inset-0 bg-repeat"
		style="background-image: url('/img/topographic-pattern.svg'); background-size: 600px 600px;"
	></div>

	<div class="relative z-10 mx-auto max-w-3xl text-white drop-shadow-lg">
		<h1 class="mb-5 text-4xl font-extrabold tracking-tight text-white drop-shadow-lg md:text-6xl">SIH3 MSBL</h1>
		<p class="text-sm leading-relaxed font-medium text-white/85 drop-shadow-md md:text-lg">
			Sistem Informasi Hidrologi, Hidro Meteorologi, &amp; HidroGeologi<br />
			Wilayah Sungai Musi Sugihan Banyuasin Lemau (WS MSBL)
		</p>
		<button
			type="button"
			onclick={() => scrollTo('map-container')}
			class="btn btn-lg mt-10 gap-2 border-white bg-[#F7A800] text-white shadow-lg transition-colors duration-300 hover:bg-white hover:text-[#F7A800]"
		>
			Peta Monitoring
			<ChevronDown class="size-5 animate-bounce" />
		</button>
	</div>
</section>

<!-- Full-screen Map -->
<section id="map-container" class="h-dvh min-h-[500px] w-full scroll-mt-0">
	<MapContainer height="100dvh" showFilters={true} />
</section>

<!-- Berita Kegiatan -->
<section class="relative bg-white px-4 py-12 md:py-16">
	<div class="mx-auto w-full max-w-screen-xl rounded-xl bg-white p-5 text-left text-gray-800">
		<h2 class="mb-4 text-3xl font-extrabold text-gray-900 md:text-4xl">Berita Kegiatan</h2>
		{#if berita?.length}
			<ol class="list-inside list-decimal space-y-3 text-sm font-medium text-gray-800 md:text-base">
				{#each berita.slice(0, 5) as item (`${item.source}-${item.link}`)}
					<li class="leading-relaxed">
						<span class="badge mr-1 text-[11px] {item.source === 'BBWSS8' ? 'badge-primary' : 'badge-info'}">
							{item.source}
						</span>
						{#if item.date}
							<span class="mr-1 text-xs text-gray-500">{formatBeritaDate(item.date)}</span>
						{/if}
						<a href={item.link} target="_blank" rel="noopener noreferrer" class="text-gray-900 transition-colors hover:text-blue-600 hover:underline">
							{item.title}
						</a>
						{#if item.excerpt}
							<p class="mt-1 mb-0 ml-6 text-xs font-normal text-gray-600 md:text-sm">{item.excerpt}</p>
						{/if}
					</li>
				{/each}
			</ol>
		{:else}
			<p class="mb-0 text-sm text-gray-500">Berita BMKG Sumsel dan BBWS Sumatera VIII belum tersedia.</p>
		{/if}
	</div>
</section>

<!-- Section Hidrometeorologi -->
<section id="hidrometeorologi" class="relative flex min-h-screen flex-col items-center justify-center bg-gray-50 py-16">
	<div class="w-full max-w-screen-xl space-y-6 px-4">
		<div class="flex flex-col justify-between gap-2 border-b border-gray-200 pb-4 md:flex-row md:items-end">
			<div>
				<span class="badge badge-primary mb-1 font-bold">BMKG Sumsel</span>
				<h2 class="text-3xl font-extrabold tracking-tight text-gray-900 md:text-4xl">Prakiraan Cuaca Kabupaten / Kota</h2>
				<p class="mt-1 mb-0 text-xs text-gray-600 md:text-sm">Wilayah Sumatera Selatan &amp; Sekitarnya</p>
			</div>
			<div class="self-start rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs text-gray-500 shadow-xs md:self-auto">
				Diperbarui: <span class="font-mono font-semibold text-blue-600">{lastUpdated} WIB</span>
			</div>
		</div>

		<div class="grid grid-cols-1 gap-4 md:grid-cols-2">
			<figure class="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-xs">
				<p class="mb-0 px-4 pt-3 pb-2 font-bold text-gray-900">Potensi Hujan</p>
				<img src="https://inderaja.bmkg.go.id/IMAGE/HIMA/H08_RP_Indonesia.png" alt="Citra Himawari BMKG Indonesia" loading="lazy" class="min-h-56 w-full object-contain" />
				<figcaption class="border-t border-gray-200 px-4 py-2 text-sm text-gray-600">Citra Himawari — BMKG</figcaption>
			</figure>
			<figure class="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-xs">
				<p class="mb-0 px-4 pt-3 pb-2 font-bold text-gray-900">Prakiraan Angin Lapisan 3000 feet</p>
				<img src="https://dataweb.bmkg.go.id/cuaca/angin/streamline-d10.jpg" alt="Peta streamline angin BMKG" loading="lazy" class="min-h-56 w-full object-contain" />
				<figcaption class="border-t border-gray-200 px-4 py-2 text-sm text-gray-600">Peta streamline angin — BMKG</figcaption>
			</figure>
		</div>

		<div class="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
			{#if prakiraanItems.length > 0}
				{#each prakiraanItems as item (item.lokasi)}
					{@const hasUrl = item.url_detail && item.url_detail !== '-'}
					<div class="flex h-full items-center justify-between gap-3 rounded-lg border border-gray-200 bg-white p-3 shadow-xs transition-all duration-200 hover:border-blue-300 hover:shadow-md">
						<div class="flex min-w-0 flex-1 flex-col pr-2">
							<span class="text-xs leading-tight text-gray-500">Hari ini</span>
							<span class="truncate font-bold text-gray-900" title={item.lokasi}>{item.lokasi}</span>
						</div>

						<svelte:element
							this={hasUrl ? 'a' : 'div'}
							href={hasUrl ? item.url_detail : undefined}
							target={hasUrl ? '_blank' : undefined}
							rel={hasUrl ? 'noopener noreferrer' : undefined}
							title={hasUrl ? `Lihat detail prakiraan ${item.lokasi}` : undefined}
							class="group flex shrink-0 items-center gap-3 rounded-lg p-2 {hasUrl ? 'transition-colors hover:bg-gray-100' : ''}"
						>
							<div class="flex flex-col items-center gap-1">
								<div class="flex items-center justify-center [&>img]:size-8 [&>svg]:size-8 {hasUrl ? 'transition-transform duration-200 group-hover:scale-110' : ''}">
									<!-- eslint-disable-next-line svelte/no-at-html-tags -->
									{@html item.hari_ini.ikon}
								</div>
								<span class="max-w-[120px] text-center text-xs leading-tight font-normal text-gray-700">
									{item.hari_ini.kondisi.kondisi}
								</span>
							</div>
							{#if hasUrl}
								<ChevronRight class="size-5 shrink-0 text-blue-600 transition-transform duration-200 group-hover:translate-x-1" />
							{/if}
						</svelte:element>
					</div>
				{/each}
			{:else}
				<div class="col-span-full flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
					<TriangleAlert class="size-4 shrink-0 text-amber-600" />
					<span>Data prakiraan cuaca belum tersedia.</span>
				</div>
			{/if}
		</div>
	</div>
</section>

<!-- Section Hidrologi -->
<section id="hidrologi" class="relative flex min-h-screen flex-col items-center justify-center bg-white py-16">
	<div class="w-full max-w-screen-xl space-y-6 px-4">
		<div class="flex flex-col justify-between gap-2 border-b border-gray-200 pb-4 md:flex-row md:items-end">
			<div>
				<span class="badge badge-primary mb-1 font-bold">Real-time Monitoring</span>
				<h2 class="text-3xl font-extrabold tracking-tight text-gray-900 md:text-4xl">Monitoring Hidrologi</h2>
				<p class="mt-1 mb-0 text-sm text-gray-600">Data curah hujan, tinggi muka air, dan stasiun cuaca otomatis.</p>
			</div>
			<div class="flex flex-wrap gap-2 text-xs">
				{#each statusBadges as st (st.label)}
					<span class="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-semibold {st.cls}">
						<span class="size-2 rounded-full {st.dot}"></span>{st.label}: {st.count}
					</span>
				{/each}
			</div>
		</div>

		<!-- Filter Tabs -->
		<div class="flex flex-wrap gap-2">
			<button
				type="button"
				class="btn btn-sm {activeHydroTab === 'all' ? 'btn-primary' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}"
				onclick={() => (activeHydroTab = 'all')}
			>
				Semua ({hydroStats.total})
			</button>
			{#each hydroSections as section (section.key)}
				<button
					type="button"
					class="btn btn-sm {activeHydroTab === section.key ? 'btn-primary' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}"
					onclick={() => (activeHydroTab = section.key)}
				>
					{section.title} ({section.data.length})
				</button>
			{/each}
		</div>

		<!-- Kelompok Pos -->
		{#each hydroSections as section (section.key)}
			{#if (activeHydroTab === 'all' || activeHydroTab === section.key) && section.data.length > 0}
				<div class="space-y-3">
					<h3 class="flex items-center gap-2 text-lg font-bold text-gray-900">
						{section.title}
						<span class="badge badge-secondary">{section.data.length} pos</span>
					</h3>
					<div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
						{#each section.data as station (station.id ?? station.nama)}
							<StationCard {station} />
						{/each}
					</div>
				</div>
			{/if}
		{/each}

		{#if hydroStats.total === 0}
			<div class="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-800">
				<TriangleAlert class="size-5 shrink-0 text-amber-600" />
				<span>Belum ada data stasiun hidrologi yang tersedia atau gagal terhubung ke API.</span>
			</div>
		{/if}
	</div>
</section>

<!-- Section Hidrogeologi -->
<section id="hidrogeologi" class="relative flex min-h-screen flex-col items-center justify-center bg-gray-50 py-16">
	<div class="w-full max-w-screen-xl space-y-6 px-4">
		<div class="border-b border-gray-200 pb-4">
			<span class="badge badge-primary mb-1 font-bold">Data CAT</span>
			<h2 class="text-3xl font-extrabold tracking-tight text-gray-900 md:text-4xl">Cekungan Air Tanah</h2>
			<p class="mt-1 mb-0 text-sm text-gray-600">
				Peta wilayah Cekungan Air Tanah dari data shapefile CAT Sumatera Selatan. Pilih area pada peta untuk melihat nama CAT.
			</p>
		</div>
		<div class="rounded-xl border border-gray-200 bg-white p-3 shadow-xs md:p-5">
			<CatMap />
		</div>
	</div>
</section>

<!-- Floating Back-to-Top Button -->
<button
	type="button"
	class="fixed right-4 bottom-4 z-[1000] inline-flex size-12 cursor-pointer items-center justify-center rounded-full bg-blue-600 text-white shadow-xl transition-all hover:bg-blue-700 active:scale-95 md:right-6 md:bottom-18"
	onclick={() => scrollTo('top')}
	aria-label="Kembali ke atas"
	title="Kembali ke atas"
>
	<ChevronUp class="size-6" />
</button>