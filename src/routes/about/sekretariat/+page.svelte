<script lang="ts">
	import { MapPin, Phone } from '@lucide/svelte';

	const infoItems = [
		{
			title: 'Alamat',
			icon: MapPin,
			badgeClass: 'bg-cyan-50 text-cyan-600',
			value: 'Jl. Soekarno Hatta no 869 Kec. Alang-alang Lebar, Kota Palembang, Sumatera Selatan 30114'
		},
		{
			title: 'Telepon',
			icon: Phone,
			badgeClass: 'bg-blue-50 text-blue-600',
			value: '+62 811 788 7443',
			href: 'tel:+628117887443'
		}
	];
</script>

<svelte:head>
	<title>Sekretariat | SIH3 MSBL</title>
</svelte:head>

<section class="space-y-6 py-6">
	<header class="border-b border-gray-200 pb-4">
		<span class="badge badge-primary mb-2">Tentang SIH3 MSBL</span>
		<h1 class="text-3xl font-extrabold tracking-tight text-gray-900">Sekretariat Pengelola</h1>
		<p class="mt-2 text-gray-600">
			Hubungi sekretariat pengelola Sistem Informasi Hidrologi, Hidro Meteorologi, dan Hidrogeologi
			WS MSBL.
		</p>
	</header>

	<div class="grid gap-5 md:grid-cols-[minmax(0,1.3fr)_minmax(18rem,1fr)]">
		<article class="flex flex-col overflow-hidden rounded-xl border border-blue-200/70 bg-white shadow-xs">
			<div class="h-2 bg-blue-600"></div>
			<div class="flex flex-1 flex-col justify-center gap-5 p-6 md:p-8">
				<div class="flex size-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
					<Phone class="size-7" aria-hidden="true" />
				</div>
				<div>
					<p class="mb-0 text-sm font-semibold tracking-wide text-blue-600 uppercase">
						Sekretariat Pengelola SIH3 WS MSBL
					</p>
					<h2 class="mt-2 text-2xl font-bold text-gray-900">Sekretariat</h2>
					<p class="mt-2 mb-0 max-w-xl leading-relaxed text-gray-600">
						Untuk informasi terkait pengelolaan SIH3 WS MSBL, silakan hubungi sekretariat melalui
						nomor telepon berikut.
					</p>
				</div>
				<a
					href="tel:+628117887443"
					class="btn btn-primary w-fit gap-2"
					aria-label="Telepon sekretariat di +628117887443"
				>
					<Phone class="size-4" aria-hidden="true" />
					+62 811 788 7443
				</a>
			</div>
		</article>

		<article class="flex flex-col rounded-xl border border-gray-200 bg-white p-6 shadow-xs">
			<h2 class="mb-5 text-lg font-bold text-gray-900">Informasi Sekretariat</h2>
			<div class="space-y-5">
				{#each infoItems as item (item.title)}
					{@const Icon = item.icon}
					<div class="flex gap-4 border-t border-gray-200 pt-5">
						<div class="flex size-10 shrink-0 items-center justify-center rounded-xl {item.badgeClass}">
							<Icon class="size-5" aria-hidden="true" />
						</div>
						<div class="space-y-1">
							<h3 class="font-semibold text-gray-900">{item.title}</h3>
							{#if item.href}
								<a href={item.href} class="text-sm text-gray-600 transition-colors hover:text-blue-600 hover:underline">
									{item.value}
								</a>
							{:else}
								<address class="text-sm leading-relaxed text-gray-600 not-italic">{item.value}</address>
							{/if}
						</div>
					</div>
				{/each}
			</div>
		</article>
	</div>
</section>