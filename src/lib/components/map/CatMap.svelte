<script lang="ts">
	import { onMount } from 'svelte';
	import type { FeatureCollection, GeoJsonProperties } from 'geojson';

	let containerElement = $state<HTMLDivElement | null>(null);
	let mapElement = $state<HTMLDivElement | null>(null);
	let mapInstance = $state<import('leaflet').Map | null>(null);
	let mapError = $state('');
	let loading = $state(true);
	let isMapActive = $state(false);
	let featureCount = $state(0);

	function calculateRingAreaKm2(ring: GeoJSON.Position[]): number {
		const earthRadiusKm = 6371.0088;
		let area = 0;

		for (let index = 0; index < ring.length; index += 1) {
			const current = ring[index];
			const next = ring[(index + 1) % ring.length];
			if (current.length < 2 || next.length < 2) continue;

			const [longitude1, latitude1] = current;
			const [longitude2, latitude2] = next;
			if (
				!Number.isFinite(longitude1) ||
				!Number.isFinite(latitude1) ||
				!Number.isFinite(longitude2) ||
				!Number.isFinite(latitude2)
			) {
				continue;
			}

			const deltaLongitude = ((longitude2 - longitude1) * Math.PI) / 180;
			const latitude1Radians = (latitude1 * Math.PI) / 180;
			const latitude2Radians = (latitude2 * Math.PI) / 180;
			area += deltaLongitude * (2 + Math.sin(latitude1Radians) + Math.sin(latitude2Radians));
		}

		return Math.abs((area * earthRadiusKm * earthRadiusKm) / 2);
	}

	function calculateAreaKm2(geometry: GeoJSON.Geometry): number | null {
		let polygons: GeoJSON.Position[][][];
		if (geometry.type === 'Polygon') {
			polygons = [geometry.coordinates];
		} else if (geometry.type === 'MultiPolygon') {
			polygons = geometry.coordinates;
		} else {
			return null;
		}

		return polygons.reduce((total, rings) => {
			const [outerRing, ...holes] = rings;
			if (!outerRing) return total;

			const polygonArea =
				calculateRingAreaKm2(outerRing) -
				holes.reduce((holeArea, ring) => holeArea + calculateRingAreaKm2(ring), 0);
			return total + Math.max(polygonArea, 0);
		}, 0);
	}

	function createPopup(properties: GeoJsonProperties, areaKm2: number | null): HTMLElement {
		const popup = document.createElement('div');
		popup.className = 'space-y-1';

		const title = document.createElement('strong');
		title.textContent =
			typeof properties?.Name === 'string' ? properties.Name : 'Cekungan Air Tanah';
		popup.append(title);

		const description = document.createElement('p');
		description.textContent = 'Cekungan Air Tanah (CAT)';
		popup.append(description);

		if (areaKm2 !== null) {
			const area = document.createElement('p');
			area.textContent = `Luas: ${new Intl.NumberFormat('id-ID', {
				maximumFractionDigits: 2
			}).format(areaKm2)} km²`;
			popup.append(area);
		}

		return popup;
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
		let disposed = false;
		let map: import('leaflet').Map | undefined;

		const handleDocumentClick = (event: MouseEvent) => {
			const path = event.composedPath();
			if (isMapActive && containerElement && !path.includes(containerElement)) {
				deactivateMap();
			}
		};

		document.addEventListener('click', handleDocumentClick);

		async function loadMap() {
			try {
				const [L, response] = await Promise.all([import('leaflet'), fetch('/api/map/cat')]);

				if (!response.ok) {
					throw new Error(`Permintaan data CAT gagal (${response.status}).`);
				}

				const data: FeatureCollection = await response.json();
				if (data.type !== 'FeatureCollection' || !Array.isArray(data.features)) {
					throw new Error('Format data CAT tidak valid.');
				}

				if (disposed || !mapElement) return;

				if (!document.getElementById('leaflet-css')) {
					const link = document.createElement('link');
					link.id = 'leaflet-css';
					link.rel = 'stylesheet';
					link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
					document.head.appendChild(link);
				}

				// Inisialisasi normal terlebih dahulu agar handler internal Leaflet terpasang utuh
				map = L.map(mapElement, { zoomControl: false });
				mapInstance = map;

				// Kunci interaksi awal sampai user mengklik peta
				deactivateMap();

				// Aktifkan peta saat user mengklik area peta
				map.on('click', activateMap);

				L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
					attribution: '&copy; OpenStreetMap contributors',
					maxZoom: 18
				}).addTo(map);
				L.control.zoom({ position: 'bottomright' }).addTo(map);

				const defaultStyle = {
					color: '#0e7490',
					weight: 1,
					fillColor: '#22d3ee',
					fillOpacity: 0.15
				};
				const selectedStyle = {
					color: '#f59e0b',
					weight: 3,
					fillColor: '#facc15',
					fillOpacity: 0.4
				};
				let selectedLayer: import('leaflet').Path | null = null;
				const catLayer = L.geoJSON(data, {
					style: defaultStyle,
					onEachFeature: (feature, layer) => {
						layer.bindPopup(createPopup(feature.properties, calculateAreaKm2(feature.geometry)));
						if (layer instanceof L.Path) {
							layer.on('click', () => {
								activateMap();
								selectedLayer?.setStyle(defaultStyle);
								selectedLayer = layer;
								selectedLayer.setStyle(selectedStyle);
								selectedLayer.bringToFront();
							});
						}
					}
				}).addTo(map);

				const bounds = catLayer.getBounds();
				if (bounds.isValid()) {
					map.fitBounds(bounds, { padding: [24, 24] });
				} else {
					map.setView([-3.2, 104.5], 7);
				}

				featureCount = data.features.length;
				loading = false;
			} catch (cause) {
				console.error('Gagal menampilkan peta hidrogeologi:', cause);
				map?.remove();
				mapInstance = null;
				mapError = 'Peta hidrogeologi gagal dimuat. Silakan muat ulang halaman.';
				loading = false;
			}
		}

		void loadMap();

		return () => {
			disposed = true;
			document.removeEventListener('click', handleDocumentClick);
			if (map) {
				map.off('click', activateMap);
				map.remove();
			}
		};
	});
</script>

<div class="space-y-3">
	<div class="flex flex-wrap items-center justify-between gap-3 text-sm">
		<p class="text-base-content/70">{featureCount} wilayah Cekungan Air Tanah</p>
		<span class="inline-flex items-center gap-2">
			<span class="size-3 rounded-sm border border-cyan-700 bg-cyan-400/50"></span>
			Cekungan Air Tanah
		</span>
	</div>

	{#if mapError}
		<div class="alert text-sm alert-error">{mapError}</div>
	{:else}
		<div
			bind:this={containerElement}
			onmouseleave={deactivateMap}
			role="region"
			aria-label="Kontainer Peta Cekungan Air Tanah"
			class="relative"
		>
			<!-- Indikator & Kontrol Interaksi Peta (Ramah Safari Desktop & iOS) -->
			{#if !loading}
				{#if !isMapActive}
					<div
						class="pointer-events-none absolute inset-x-0 bottom-5 z-[900] flex justify-center px-4"
					>
						<button
							type="button"
							onclick={activateMap}
							class="pointer-events-auto flex cursor-pointer touch-manipulation items-center gap-2 rounded-full border border-base-300 bg-base-100/95 px-4 py-2 text-xs font-semibold text-base-content shadow-lg transition hover:scale-105 hover:bg-base-100"
						>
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
							class="btn cursor-pointer touch-manipulation gap-1.5 rounded-full border border-base-300 bg-base-100/95 text-xs text-base-content shadow-md btn-xs hover:bg-base-200"
						>
							<span>🔒 Kunci Peta</span>
						</button>
					</div>
				{/if}
			{/if}

			<!-- Map Canvas Element: class statis agar tidak menimpa class .leaflet-container -->
			<div
				bind:this={mapElement}
				class="h-[65vh] min-h-96 w-full overflow-hidden rounded-lg bg-base-200"
				aria-label="Peta Cekungan Air Tanah wilayah Sumatera Selatan"
			></div>

			{#if loading}
				<div
					class="absolute inset-0 z-[950] flex h-[65vh] min-h-96 items-center justify-center rounded-lg bg-base-200/80"
				>
					<span class="loading loading-lg loading-spinner text-primary" aria-label="Memuat peta"
					></span>
				</div>
			{/if}
		</div>
	{/if}
</div>