<script lang="ts">
	import { onMount } from 'svelte';
	import { booleanPointInPolygon, point } from '@turf/turf';
	import type { Feature, GeoJsonProperties, MultiPolygon, Polygon } from 'geojson';
	import type { Layer } from 'leaflet';

	interface Props {
		height?: string;
		showFilters?: boolean;
	}

	interface MapStation {
		id: number;
		station_name: string;
		location?: string | null;
		latitude: number;
		longitude: number;
		elevasi: number | null;
		sungai: string | null;
		station_type: number;
	}

	let { height = '500px', showFilters = true }: Props = $props();

	let containerElement = $state<HTMLElement | null>(null);
	let mapElement = $state<HTMLElement | null>(null);
	let mapInstance = $state<any>(null);
	let isMapLoaded = $state(false);
	let isMapActive = $state(false);
	let stations = $state<MapStation[]>([]);
	let stationCount = $state({ awlr: 0, arr: 0, aws: 0, cctv: 0 });
	let riverNames = $state<string[]>([]);
	let selectedRiver = $state('');
	let riverLayerGroups = $state<Record<string, any>>({});
	let dasNames = $state<string[]>([]);
	let dasCount = $state(0);
	let selectedDas = $state('');
	let dasLayerGroups = $state<Record<string, any>>({});
	let activeDropdown = $state<'type' | 'river' | 'das' | null>(null);

	// Tempat menyimpan LayerGroup untuk masing-masing filter
	let layers = $state<Record<string, any>>({});

	// Overlay Layer Filter States (Svelte 5 Runes)
	let overlayFilters = $state({
		tma: true,
		curahHujan: true,
		bmkgWarning: true,
		cctv: true,
		catEsdm: false,
		ws: true
	});

	function isDasFeature(feature: Feature): feature is Feature<Polygon | MultiPolygon> {
		return feature.geometry?.type === 'Polygon' || feature.geometry?.type === 'MultiPolygon';
	}

	function stationsInDas(feature: Feature<Polygon | MultiPolygon>): MapStation[] {
		return stations
			.filter((station) =>
				booleanPointInPolygon(point([station.longitude, station.latitude]), feature)
			)
			.sort((a, b) => {
				const aElevation =
					typeof a.elevasi === 'number' && Number.isFinite(a.elevasi) ? a.elevasi : null;
				const bElevation =
					typeof b.elevasi === 'number' && Number.isFinite(b.elevasi) ? b.elevasi : null;
				if (aElevation === null) return bElevation === null ? 0 : 1;
				if (bElevation === null) return -1;
				return bElevation - aElevation;
			});
	}

	function createWsPopup(properties: GeoJsonProperties, dasStations: MapStation[]): HTMLElement {
		const popup = document.createElement('div');
		popup.className = 'min-w-56 text-xs';

		const title = document.createElement('strong');
		title.className = 'mb-2 block text-sm';
		title.textContent =
			typeof properties?.NAMA_DAS === 'string' ? `DAS ${properties.NAMA_DAS}` : 'Wilayah Sungai';
		popup.append(title);

		const numberFormat = new Intl.NumberFormat('id-ID', {
			minimumFractionDigits: 2,
			maximumFractionDigits: 2
		});
		const areaProperties = [
			['LUAS_HA', properties?.LUAS_HA],
			['LUAS_KM', properties?.Luas_KM ?? properties?.LUAS_KM]
		];

		for (const [key, value] of areaProperties) {
			const row = document.createElement('div');
			row.className = 'grid grid-cols-2 gap-2 border-t border-base-200 py-1';

			const propertyName = document.createElement('span');
			propertyName.className = 'font-semibold';
			propertyName.textContent = key;

			const propertyValue = document.createElement('span');
			propertyValue.textContent =
				typeof value === 'number' && Number.isFinite(value) ? numberFormat.format(value) : '-';

			row.append(propertyName, propertyValue);
			popup.append(row);
		}

		const stationHeading = document.createElement('strong');
		stationHeading.className = 'mb-2 mt-3 block text-sm';
		stationHeading.textContent = `Pos dalam DAS (${dasStations.length})`;
		popup.append(stationHeading);

		if (dasStations.length === 0) {
			const emptyMessage = document.createElement('p');
			emptyMessage.textContent = 'Tidak ada pos pada DAS ini.';
			popup.append(emptyMessage);
			return popup;
		}

		const tableContainer = document.createElement('div');
		tableContainer.className = 'max-h-64 overflow-x-auto overflow-y-auto';
		const table = document.createElement('table');
		table.className = 'w-full border-collapse text-left';
		const tableHead = document.createElement('thead');
		const headerRow = document.createElement('tr');
		for (const header of ['ID Pos', 'Nama Pos', 'Elevasi', 'Nama Sungai (PDA)']) {
			const cell = document.createElement('th');
			cell.className = 'border-b border-base-300 px-2 py-1 font-semibold';
			cell.textContent = header;
			headerRow.append(cell);
		}
		tableHead.append(headerRow);

		const tableBody = document.createElement('tbody');
		for (const station of dasStations) {
			const row = document.createElement('tr');
			const values = [
				String(station.id),
				station.station_name,
				typeof station.elevasi === 'number' && Number.isFinite(station.elevasi)
					? `${station.elevasi} m`
					: '-',
				station.station_type === 2 ? station.sungai || '-' : '-'
			];
			for (const value of values) {
				const cell = document.createElement('td');
				cell.className = 'border-b border-base-200 px-2 py-1 align-top';
				cell.textContent = value;
				row.append(cell);
			}
			tableBody.append(row);
		}

		table.append(tableHead, tableBody);
		tableContainer.append(table);
		popup.append(tableContainer);

		return popup;
	}

	function toggleDropdown(name: 'type' | 'river' | 'das') {
		activeDropdown = activeDropdown === name ? null : name;
	}

	function activateMap() {
		if (!mapInstance || isMapActive) return;
		isMapActive = true;
		mapInstance.scrollWheelZoom?.enable();
		mapInstance.dragging?.enable();
		mapInstance.touchZoom?.enable();
		if (mapElement) {
			mapElement.style.cursor = 'grab';
		}
	}

	function deactivateMap() {
		if (!mapInstance) return;
		isMapActive = false;
		mapInstance.scrollWheelZoom?.disable();
		mapInstance.dragging?.disable();
		mapInstance.touchZoom?.disable();
		if (mapElement) {
			mapElement.style.cursor = 'pointer';
		}
	}

	onMount(() => {
		let L: any;

		const handleDocumentClick = (event: MouseEvent) => {
			const path = event.composedPath();

			// 1. Tutup dropdown jika klik di luar elemen dropdown
			if (activeDropdown) {
				const isInsideDropdown = path.some(
					(node) => node instanceof Element && node.hasAttribute('data-map-dropdown')
				);
				if (!isInsideDropdown) {
					activeDropdown = null;
				}
			}

			// 2. Kunci kembali interaksi peta jika klik di luar kontainer peta
			if (isMapActive && containerElement && !path.includes(containerElement)) {
				deactivateMap();
			}
		};

		document.addEventListener('click', handleDocumentClick);

		async function initMap() {
			try {
				L = (await import('leaflet')).default;
				if (!document.getElementById('leaflet-css')) {
					const link = document.createElement('link');
					link.id = 'leaflet-css';
					link.rel = 'stylesheet';
					link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
					document.head.appendChild(link);
				}

				if (mapElement && !mapInstance) {
					// Default coords for Palembang / South Sumatra
					const defaultLat = -3.457;
					const defaultLng = 104.128;

					// Inisialisasi normal terlebih dahulu agar seluruh handler Leaflet terpasang utuh
					mapInstance = L.map(mapElement, {
						zoomControl: false
					}).setView([defaultLat, defaultLng], 7);

					// Langsung kunci interaksi awal sampai user mengklik peta
					deactivateMap();

					// Aktifkan peta saat user mengklik langsung di badan peta
					mapInstance.on('click', activateMap);

					// OpenStreetMap Basemap
					L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
						attribution: '&copy; OpenStreetMap | ATAB API BBWS Sumatera VIII',
						maxZoom: 18
					}).addTo(mapInstance);

					L.control.zoom({ position: 'bottomright' }).addTo(mapInstance);

					// 1. Inisialisasi LayerGroup untuk setiap kategori
					const layerGroups = {
						tma: L.layerGroup(),
						curahHujan: L.layerGroup(),
						bmkgWarning: L.layerGroup(),
						cctv: L.layerGroup(),
						catEsdm: L.layerGroup(),
						ws: L.layerGroup()
					};

					// Fetch Live Stations from ATAB API endpoint
					try {
						const res = await fetch('/api/hidrologi/stations');
						const data = await res.json();
						if (data.success && Array.isArray(data.stations)) {
							stations = data.stations.filter(
								(station: MapStation) =>
									Number.isFinite(station.latitude) && Number.isFinite(station.longitude)
							);
							let awlr = 0,
								arr = 0,
								aws = 0,
								cctv = 0;
							const stationRiverLayers = new Map<string, any>();
							const stationRiverNames = new Set<string>();

							stations.forEach((stn) => {
								if (!stn.latitude || !stn.longitude) return;

								let iconHtml = '💧';
								let badgeColor = 'bg-primary text-white';
								let typeName = 'Pos Duga Air';
								let targetLayer = layerGroups.tma;

								if (stn.station_type === 1) {
									iconHtml = '🌧️';
									badgeColor = 'bg-info text-white';
									typeName = 'Pos Hujan';
									targetLayer = layerGroups.curahHujan;
									arr++;
								} else if (stn.station_type === 2) {
									iconHtml = '💧';
									badgeColor = 'bg-blue-600 text-white';
									typeName = 'Pos Duga Air';
									const riverName = typeof stn.sungai === 'string' ? stn.sungai.trim() : '';
									let riverLayer = stationRiverLayers.get(riverName);
									if (!riverLayer) {
										riverLayer = L.layerGroup();
										stationRiverLayers.set(riverName, riverLayer);
									}
									targetLayer = riverLayer;
									if (riverName) stationRiverNames.add(riverName);
									awlr++;
								} else if (stn.station_type === 3) {
									iconHtml = '⛅';
									badgeColor = 'bg-warning text-black';
									typeName = 'Pos Klimatologi';
									targetLayer = layerGroups.bmkgWarning;
									aws++;
								} else if (stn.station_type === 4) {
									iconHtml = '📷';
									badgeColor = 'bg-purple-600 text-white';
									typeName = 'CCTV / PTZ';
									targetLayer = layerGroups.cctv;
									cctv++;
								}

								const customIcon = L.divIcon({
									className: 'custom-div-icon',
									html: `<div class="w-7 h-7 rounded-full ${badgeColor} flex items-center justify-center font-bold text-xs shadow-lg border-2 border-white transform hover:scale-125 transition-transform">${iconHtml}</div>`,
									iconSize: [28, 28],
									iconAnchor: [14, 14]
								});

								const marker = L.marker([stn.latitude, stn.longitude], {
									icon: customIcon
								}).bindPopup(`
										<div class="p-2 text-xs">
											<div class="flex items-center gap-1 mb-1">
												<span class="font-bold text-xs uppercase px-1.5 py-0.5 rounded bg-blue-100 text-blue-800">${typeName}</span>
											</div>
											<h4 class="font-black text-sm text-gray-900 mb-1">${stn.station_name}</h4>
											<p class="text-gray-700"><strong>Sungai:</strong> ${stn.sungai || '-'}</p>
											<p class="text-gray-700"><strong>Lokasi:</strong> ${stn.location || '-'}</p>
											<p class="text-gray-600"><strong>Elevasi:</strong> ${stn.elevasi ?? '-'} m</p>
											<p class="text-[10px] text-gray-400 mt-1">ID Stasiun ATAB: #${stn.id}</p>
										</div>
									`);
								marker.addTo(targetLayer);
							});

							for (const riverLayer of stationRiverLayers.values()) {
								layerGroups.tma.addLayer(riverLayer);
							}
							riverLayerGroups = Object.fromEntries(stationRiverLayers);
							riverNames = [...stationRiverNames].sort((a, b) => a.localeCompare(b, 'id'));
							stationCount = { awlr, arr, aws, cctv };
						}
					} catch (apiErr) {
						console.warn('API station fetch note:', apiErr);
					}

					try {
						const res = await fetch('/api/map/ws');
						if (!res.ok) {
							throw new Error(`Permintaan data wilayah sungai gagal (${res.status}).`);
						}

						const data = await res.json();
						if (data.type !== 'FeatureCollection' || !Array.isArray(data.features)) {
							throw new Error('Format data wilayah sungai tidak valid.');
						}

						const wsLayersByDas = new Map<string, any>();
						const wsDasNames = new Set<string>();
						const wsDasAreas = new Map<string, number>();

						for (const feature of data.features as Feature[]) {
							const dasName =
								typeof feature.properties?.NAMA_DAS === 'string'
									? feature.properties.NAMA_DAS.trim()
									: '';
							let dasLayer = wsLayersByDas.get(dasName);
							if (!dasLayer) {
								dasLayer = L.layerGroup();
								wsLayersByDas.set(dasName, dasLayer);
							}

							L.geoJSON(feature, {
								style: {
									color: '#2563eb',
									weight: 2,
									fillColor: '#60a5fa',
									fillOpacity: 0.08
								},
								onEachFeature: (wsFeature: Feature, layer: Layer) => {
									const matchingStations = isDasFeature(wsFeature) ? stationsInDas(wsFeature) : [];
									layer.bindPopup(createWsPopup(wsFeature.properties, matchingStations));
								}
							}).addTo(dasLayer);

							if (dasName) {
								wsDasNames.add(dasName);
								const areaKm2 = feature.properties?.Luas_KM ?? feature.properties?.LUAS_KM;
								const areaHectares = feature.properties?.LUAS_HA;
								const area =
									typeof areaKm2 === 'number' && Number.isFinite(areaKm2)
										? areaKm2
										: typeof areaHectares === 'number' && Number.isFinite(areaHectares)
											? areaHectares / 100
											: 0;
								wsDasAreas.set(dasName, Math.max(wsDasAreas.get(dasName) ?? 0, area));
							}
						}

						for (const dasLayer of wsLayersByDas.values()) {
							layerGroups.ws.addLayer(dasLayer);
						}
						dasLayerGroups = Object.fromEntries(wsLayersByDas);
						dasCount = wsDasNames.size;
						dasNames = [...wsDasNames]
							.sort(
								(a, b) =>
									(wsDasAreas.get(b) ?? 0) - (wsDasAreas.get(a) ?? 0) || a.localeCompare(b, 'id')
							)
							.slice(0, 10);
					} catch (apiErr) {
						console.error('Gagal memuat layer wilayah sungai:', apiErr);
					}

					layers = layerGroups;
					isMapLoaded = true;
				}
			} catch (err) {
				console.warn('Leaflet load note:', err);
				isMapLoaded = true;
			}
		}

		initMap();

		return () => {
			document.removeEventListener('click', handleDocumentClick);
			if (mapInstance) {
				mapInstance.off('click', activateMap);
				mapInstance.remove();
			}
		};
	});

	// 3. Svelte 5 Effect untuk reaktivitas filter layer
	$effect(() => {
		if (!mapInstance) return;
		Object.entries(overlayFilters).forEach(([key, isEnabled]) => {
			const layerGroup = layers[key];
			if (!layerGroup) return;

			if (isEnabled) {
				if (!mapInstance.hasLayer(layerGroup)) {
					mapInstance.addLayer(layerGroup);
				}
			} else {
				if (mapInstance.hasLayer(layerGroup)) {
					mapInstance.removeLayer(layerGroup);
				}
			}
		});
	});

	$effect(() => {
		const tmaLayer = layers.tma;
		if (!tmaLayer) return;

		for (const [riverName, riverLayer] of Object.entries(riverLayerGroups)) {
			const shouldShow = !selectedRiver || riverName === selectedRiver;
			const isVisible = tmaLayer.hasLayer(riverLayer);

			if (shouldShow && !isVisible) {
				tmaLayer.addLayer(riverLayer);
			} else if (!shouldShow && isVisible) {
				tmaLayer.removeLayer(riverLayer);
			}
		}
	});

	$effect(() => {
		const wsLayer = layers.ws;
		if (!wsLayer) return;

		for (const [dasName, dasLayer] of Object.entries(dasLayerGroups)) {
			const shouldShow = !selectedDas || dasName === selectedDas;
			const isVisible = wsLayer.hasLayer(dasLayer);

			if (shouldShow && !isVisible) {
				wsLayer.addLayer(dasLayer);
			} else if (!shouldShow && isVisible) {
				wsLayer.removeLayer(dasLayer);
			}
		}
	});
</script>

<div
	bind:this={containerElement}
	onmouseleave={deactivateMap}
	role="region"
	aria-label="Peta Geospasial SIH3"
	class="relative w-full rounded-2xl border border-base-300 bg-base-200 shadow-md"
>
	<!-- Top Overlay Bar: Filter Layer Controls -->
	{#if showFilters}
		<div
			class="absolute top-3 right-3 left-3 z-[1000] flex flex-wrap items-center justify-end gap-2 rounded-xl border border-base-200 bg-base-100/95 p-2.5 text-xs shadow-sm"
		>
			<div class="flex items-center gap-2 font-bold text-base-content">
				<svg
					xmlns="http://www.w3.org/2000/svg"
					class="pointer-events-none h-4 w-4 text-primary"
					fill="none"
					viewBox="0 0 24 24"
					stroke="currentColor"
				>
					<path
						stroke-linecap="round"
						stroke-linejoin="round"
						stroke-width="2"
						d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z"
					/>
				</svg>
				<span>Layer Filter Overlay:</span>
			</div>

			<!-- Dropdown Tipe Pos -->
			<div class="relative" data-map-dropdown="type">
				<button
					type="button"
					class="btn cursor-pointer gap-2 bg-base-100 text-base-content btn-sm"
					aria-expanded={activeDropdown === 'type'}
					onclick={() => toggleDropdown('type')}
				>
					<span>Tipe Pos</span>
					<svg
						xmlns="http://www.w3.org/2000/svg"
						class="pointer-events-none h-4 w-4"
						fill="none"
						viewBox="0 0 24 24"
						stroke="currentColor"
					>
						<path
							stroke-linecap="round"
							stroke-linejoin="round"
							stroke-width="2"
							d="m19 9-7 7-7-7"
						/>
					</svg>
				</button>

				{#if activeDropdown === 'type'}
					<div
						role="group"
						aria-label="Filter layer peta"
						class="absolute right-0 z-[1010] mt-2 flex w-64 flex-col gap-1 rounded-xl border border-base-200 bg-base-100 p-2 text-base-content shadow-xl"
					>
						<label
							class="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-2 hover:bg-base-200"
						>
							<input
								type="checkbox"
								bind:checked={overlayFilters.tma}
								class="checkbox checkbox-xs checkbox-primary"
							/>
							<span class="font-medium">Pos Duga Air ({stationCount.awlr || 7})</span>
						</label>
						<label
							class="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-2 hover:bg-base-200"
						>
							<input
								type="checkbox"
								bind:checked={overlayFilters.curahHujan}
								class="checkbox checkbox-xs checkbox-info"
							/>
							<span class="font-medium">Pos Curah Hujan ({stationCount.arr || 2})</span>
						</label>
						<label
							class="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-2 hover:bg-base-200"
						>
							<input
								type="checkbox"
								bind:checked={overlayFilters.bmkgWarning}
								class="checkbox checkbox-xs checkbox-warning"
							/>
							<span class="font-medium">Pos Klimatologi ({stationCount.aws || 1})</span>
						</label>
						<label
							class="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-2 hover:bg-base-200"
						>
							<input
								type="checkbox"
								bind:checked={overlayFilters.cctv}
								class="checkbox checkbox-xs checkbox-accent"
							/>
							<span class="font-medium">CCTV ({stationCount.cctv || 1})</span>
						</label>
					</div>
				{/if}
			</div>

			<!-- Dropdown Sungai -->
			<div class="relative" data-map-dropdown="river">
				<button
					type="button"
					class="btn cursor-pointer gap-2 bg-base-100 text-base-content btn-sm"
					disabled={riverNames.length === 0}
					aria-expanded={activeDropdown === 'river'}
					onclick={() => toggleDropdown('river')}
				>
					<span class="max-w-40 truncate">{selectedRiver || `Sungai (${riverNames.length})`}</span>
					<svg
						xmlns="http://www.w3.org/2000/svg"
						class="pointer-events-none h-4 w-4"
						fill="none"
						viewBox="0 0 24 24"
						stroke="currentColor"
					>
						<path
							stroke-linecap="round"
							stroke-linejoin="round"
							stroke-width="2"
							d="m19 9-7 7-7-7"
						/>
					</svg>
				</button>

				{#if activeDropdown === 'river'}
					<div
						role="group"
						aria-label="Pilih sungai"
						class="absolute right-0 z-[1010] mt-2 flex max-h-64 w-64 flex-col gap-1 overflow-y-auto rounded-xl border border-base-200 bg-base-100 p-2 text-base-content shadow-xl"
					>
						<button
							type="button"
							class="w-full cursor-pointer rounded-lg px-3 py-2 text-left text-base-content hover:bg-base-200"
							onclick={() => {
								selectedRiver = '';
								activeDropdown = null;
							}}
						>
							Semua Sungai ({riverNames.length})
						</button>
						{#each riverNames as riverName (riverName)}
							<button
								type="button"
								class="w-full cursor-pointer rounded-lg px-3 py-2 text-left text-base-content hover:bg-base-200"
								onclick={() => {
									selectedRiver = riverName;
									activeDropdown = null;
								}}
							>
								{riverName}
							</button>
						{/each}
					</div>
				{/if}
			</div>

			<!-- Dropdown DAS -->
			<div class="relative" data-map-dropdown="das">
				<button
					type="button"
					class="btn cursor-pointer gap-2 bg-base-100 text-base-content btn-sm"
					disabled={dasNames.length === 0}
					aria-expanded={activeDropdown === 'das'}
					onclick={() => toggleDropdown('das')}
				>
					<span class="max-w-40 truncate">
						{selectedDas || `DAS (${dasCount})`}
					</span>
					<svg
						xmlns="http://www.w3.org/2000/svg"
						class="pointer-events-none h-4 w-4"
						fill="none"
						viewBox="0 0 24 24"
						stroke="currentColor"
					>
						<path
							stroke-linecap="round"
							stroke-linejoin="round"
							stroke-width="2"
							d="m19 9-7 7-7-7"
						/>
					</svg>
				</button>

				{#if activeDropdown === 'das'}
					<div
						role="group"
						aria-label="Pilih DAS"
						class="absolute right-0 z-[1010] mt-2 flex max-h-64 w-64 flex-col gap-1 overflow-y-auto rounded-xl border border-base-200 bg-base-100 p-2 text-base-content shadow-xl"
					>
						<button
							type="button"
							class="w-full cursor-pointer rounded-lg px-3 py-2 text-left text-base-content hover:bg-base-200"
							onclick={() => {
								selectedDas = '';
								activeDropdown = null;
							}}
						>
							Semua DAS ({dasCount})
						</button>
						{#each dasNames as dasName (dasName)}
							<button
								type="button"
								class="w-full cursor-pointer rounded-lg px-3 py-2 text-left text-base-content hover:bg-base-200"
								onclick={() => {
									selectedDas = dasName;
									activeDropdown = null;
								}}
							>
								{dasName}
							</button>
						{/each}
					</div>
				{/if}
			</div>
		</div>
	{/if}

	<!-- Indikator & Kontrol Interaksi Peta (Click-to-Interact) -->
	{#if isMapLoaded}
		{#if !isMapActive}
			<div
				class="pointer-events-none absolute inset-x-0 bottom-5 z-[900] flex justify-center px-4"
			>
				<button
					type="button"
					onclick={activateMap}
					class="pointer-events-auto flex cursor-pointer items-center gap-2 rounded-full border border-base-300 bg-base-100/95 px-4 py-2 text-xs font-semibold text-base-content shadow-lg transition hover:scale-105 hover:bg-base-100"
				>
					<svg
						xmlns="http://www.w3.org/2000/svg"
						class="h-4 w-4 text-primary"
						fill="none"
						viewBox="0 0 24 24"
						stroke="currentColor"
					>
						<path
							stroke-linecap="round"
							stroke-linejoin="round"
							stroke-width="2"
							d="M15 15l-2 5L9 9l11 4-5 2zm0 0l5 5M7.188 2.239l.777 2.897M5.136 7.965l-2.898-.777M13.95 4.05l-2.122 2.122m-5.657 5.656l-2.12 2.122"
						/>
					</svg>
					<span>Klik peta untuk mengaktifkan zoom & geser</span>
				</button>
			</div>
		{:else}
			<div class="absolute bottom-5 left-3 z-[900]">
				<button
					type="button"
					onclick={deactivateMap}
					class="btn gap-1.5 rounded-full border border-base-300 bg-base-100/95 text-xs text-base-content shadow-md btn-xs hover:bg-base-200"
				>
					<span>🔒 Kunci Peta</span>
				</button>
			</div>
		{/if}
	{/if}

	<!-- Map Canvas Element: class harus statis agar class .leaflet-container milik Leaflet tidak tertimpa -->
	<div
		bind:this={mapElement}
		aria-label="Area kanvas peta interaktif"
		style="height: {height};"
		class="z-10 w-full overflow-hidden rounded-2xl"
	>
		{#if !isMapLoaded}
			<div class="flex h-full w-full flex-col items-center justify-center gap-3 bg-base-200">
				<span class="loading loading-md loading-spinner text-primary"></span>
				<span class="text-xs opacity-70">Memuat Peta Geospasial ATAB...</span>
			</div>
		{/if}
	</div>
</div>