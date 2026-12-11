<script lang="ts">
	import { MapPin, Phone, Mail, Globe } from '@lucide/svelte';

	type ContactType = 'phone' | 'instagram' | 'youtube' | 'facebook' | 'twitter' | 'mail' | 'web';

	interface LembagaItem {
		nama: string;
		logo: string;
		logoAlt: string;
		alamat: string;
		kontak: {
			type: ContactType;
			label: string;
			href: string;
		}[];
	}

	const socialSvgPaths: Record<'instagram' | 'youtube' | 'facebook' | 'twitter', string> = {
		instagram:
			'<rect width="20" height="20" x="2" y="2" rx="5" ry="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" x2="17.51" y1="6.5" y2="6.5"/>',
		youtube:
			'<path d="M2.5 17a24.12 24.12 0 0 1 0-10 2 2 0 0 1 1.4-1.4 49.56 49.56 0 0 1 16.2 0A2 2 0 0 1 21.5 7a24.12 24.12 0 0 1 0 10 2 2 0 0 1-1.4 1.4 49.55 49.55 0 0 1-16.2 0A2 2 0 0 1 2.5 17"/><path d="m10 15 5-3-5-3z"/>',
		facebook: '<path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/>',
		twitter:
			'<path d="M22 4s-.7 2.1-2 3.4c1.6 10-9.4 17.3-18 11.6 2.2.1 4.4-.6 6-2C3 15.5.5 9.6 3 5c2.2 2.6 5.6 4.1 9 4-.9-4.2 4-6.6 7-3.8 1.1 0 3-1 3-1z"/>'
	};

	const lembagaList: LembagaItem[] = [
		{
			nama: 'Balai Besar Wilayah Sungai Sumatera VIII',
			logo: '/img/logo-pu.png',
			logoAlt: 'Logo BBWS Sumatera VIII',
			alamat:
				'Jl. Soekarno Hatta no 869 Kec. Alang-alang Lebar, Kota Palembang, Sumatera Selatan 30114',
			kontak: [
				{ type: 'phone', label: '08117887443 (Unit Sisda)', href: 'tel:+628117887443' },
				{ type: 'phone', label: '085363902476', href: 'tel:+6285363902476' },
				{ type: 'instagram', label: '@sda_pu_sumatera8', href: 'https://instagram.com/@pu_sda_sumatera8' },
				{ type: 'youtube', label: '@bbwssumateraviii4910', href: 'https://www.youtube.com/@bbwssumateraviii4910' },
				{ type: 'facebook', label: '@bbwssum viii', href: 'https://facebook.com' },
				{ type: 'twitter', label: '@bbwss8', href: 'https://twitter.com' },
				{ type: 'mail', label: 'tkpsdawsmsbl@gmail.com', href: 'mailto:tkpsdawsmsbl@gmail.com' },
				{ type: 'web', label: 'sda.pu.go.id/balai/bbwssumatera8', href: 'https://sda.pu.go.id/balai/bbwssumatera8' }
			]
		},
		{
			nama: 'Badan Meteorologi, Klimatologi, dan Geofisika Sumatera Selatan',
			logo: '/img/logo_bmkg.webp',
			logoAlt: 'Badan Meteorologi, Klimatologi, dan Geofisika Sumatera Selatan',
			alamat:
				'Jl. Mayjen Yusuf Singedekane Kawasan Musi II No.16, Keramasan, kec. Kertapati, Kota Palembang, Sumatera Selatan 30259',
			kontak: [
				{ type: 'phone', label: '08117896223', href: 'tel:+628117896223' },
				{ type: 'instagram', label: '@BMKG.staklimsumsel', href: 'https://instagram.com/@BMKG.staklimsumsel' },
				{ type: 'facebook', label: '@Stasiun Klimatologi Sumatera Selatan', href: 'https://facebook.com/@StasiunKlimatologiSumateraSelatan' },
				{ type: 'mail', label: 'staklim_sumsel@bmkg.go.id', href: 'mailto:staklim_sumsel@bmkg.go.id' }
			]
		},
		{
			nama: 'Dinas Pengelola Sumber Daya Air Provinsi Sumatera Selatan',
			logo: '/img/sumsel-flag.webp',
			logoAlt: 'Pemerintah Provinsi Sumatera Selatan',
			alamat:
				'Jl. Kapten Anwar Sastro Sungai Pangeran Kecamatan Ilir Timur 1, Kota Palembang, Sumatera Selatan 30121',
			kontak: [
				{ type: 'phone', label: '081229778791', href: 'tel:+6281229778791' },
				{ type: 'instagram', label: '@dinaspsdaprov.sumsel', href: 'https://instagram.com/@dinaspsdaprov.sumsel' },
				{ type: 'youtube', label: '@dpsdaprovsumsel5415', href: 'https://www.youtube.com/@:dpsdaprovsumsel5415' },
				{ type: 'web', label: 'dpsda.sumselprov.go.id', href: 'https://dpsda.sumselprov.go.id' }
			]
		},
		{
			nama: 'Badan Pengelola Daerah Aliran Sungai Musi (Hulu)',
			logo: '/img/logo_kemenhut.png',
			logoAlt: 'Kementerian Kehutanan',
			alamat:
				'Komplek Perkantoran Kehutanan, Jalan Kolonel H. Burlian KM 6.5, Punti Kayu, Palembang, Sumatera Selatan 31654',
			kontak: [
				{ type: 'phone', label: '0895374439119', href: 'tel:+62895374439119' },
				{ type: 'instagram', label: '@bpdas_musi', href: 'https://instagram.com/@bpdas_musi' },
				{ type: 'youtube', label: '@bpdashlmusi1678', href: 'https://www.youtube.com/@bpdashlmusi1678' }
			]
		}
	];
</script>

<svelte:head>
	<title>Lembaga Pengelola | SIH3 MSBL</title>
</svelte:head>

<section class="space-y-6 py-6">
	<header class="border-b border-gray-200 pb-4">
		<span class="badge badge-primary mb-2">Tentang SIH3 MSBL</span>
		<h1 class="text-3xl font-extrabold tracking-tight text-gray-900">Lembaga Pengelola</h1>
		<p class="mt-2 text-gray-600">
			Lembaga yang berperan dalam pengelolaan informasi sumber daya air dan lingkungan.
		</p>
	</header>

	<div class="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
		{#each lembagaList as item (item.nama)}
			<article class="flex flex-col rounded-xl border border-gray-200 bg-white shadow-xs">
				<div class="flex flex-1 flex-col gap-4 p-5">
					<div class="flex min-h-16 items-center justify-center">
						<img src={item.logo} alt={item.logoAlt} class="size-28 object-contain" />
					</div>

					<h2 class="mb-3 text-center text-lg font-bold leading-snug text-gray-900">
						{item.nama}
					</h2>

					<div class="space-y-2 text-left text-sm">
						<p class="mb-0 flex items-center gap-2 font-semibold text-gray-900">
							<MapPin class="size-4 shrink-0 text-blue-600" />
							Alamat
						</p>
						<p class="mb-0 text-gray-600">{item.alamat}</p>
					</div>

					<div class="mt-auto border-t border-gray-200 pt-3">
						<div class="flex flex-col gap-2.5 text-left text-sm">
							{#each item.kontak as kontak (kontak.href + kontak.label)}
								{@const isPhone = kontak.type === 'phone'}
								<a
									href={kontak.href}
									target={isPhone ? undefined : '_blank'}
									rel={isPhone ? undefined : 'noopener noreferrer'}
									class="flex items-center gap-2 transition-colors hover:underline {isPhone
										? 'text-gray-700 hover:text-blue-600'
										: 'text-blue-600 hover:text-blue-700'}"
								>
									{#if kontak.type === 'phone'}
										<Phone class="size-4 shrink-0 text-blue-600" />
									{:else if kontak.type === 'mail'}
										<Mail class="size-4 shrink-0" />
									{:else if kontak.type === 'web'}
										<Globe class="size-4 shrink-0" />
									{:else}
										<svg
											xmlns="http://www.w3.org/2000/svg"
											class="size-4 shrink-0"
											viewBox="0 0 24 24"
											fill="none"
											stroke="currentColor"
											stroke-width="2"
											stroke-linecap="round"
											stroke-linejoin="round"
										>
											<!-- eslint-disable-next-line svelte/no-at-html-tags -->
											{@html socialSvgPaths[kontak.type]}
										</svg>
									{/if}
									<span class="break-all">{kontak.label}</span>
								</a>
							{/each}
						</div>
					</div>
				</div>
			</article>
		{/each}
	</div>
</section>