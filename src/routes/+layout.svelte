<script lang="ts">
	import './layout.css'; // Sesuaikan path CSS global Anda (misal: './layout.css' atau '../app.css')
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { Boxes, KeyRound } from '@lucide/svelte';
	import Navbar from '$lib/components/Navbar.svelte';

	let { children, data } = $props();

	const isAdminRoute = $derived(page.url.pathname.startsWith('/admin') || page.url.pathname.startsWith('/m'));
	const isHomePage = $derived(page.url.pathname === resolve('/'));
</script>

{#if isAdminRoute}
	<!-- Area /admin sepenuhnya ditangani oleh src/routes/admin/+layout.svelte -->
	{@render children()}
{:else}
	<!-- Area Publik: Top Navigation + Konten + Footer -->
	<div class="flex min-h-screen flex-col">
		<Navbar variant="landing" peringatanCuacaAktif={data?.peringatanCuacaAktif} />

		<main
			class={`mx-auto w-full flex-1 ${
				isHomePage
					? 'max-w-none px-0 py-0'
					: 'max-w-screen-xl px-4 py-6 sm:px-6 lg:px-8'
			}`}
		>
			{@render children()}
		</main>

<footer class="w-full border-t border-gray-200 bg-gray-100/80 text-gray-700">
	<div
		class="flex w-full flex-col items-center justify-between gap-4 px-4 py-6 sm:flex-row sm:px-6 lg:px-8"
	>
		<div class="flex items-center gap-2 text-sm font-medium text-gray-800">
			<Boxes class="size-5 text-blue-600" />
			<span>
				SIH3 MSBL &copy; {new Date().getFullYear()} — Sistem Informasi Hidrologi,
				Hidrometeorologi, dan Hidrogeologi
			</span>
		</div>
		<div class="flex items-center gap-4 text-sm font-normal text-gray-600">
			<a href={resolve('/about')} class="transition-colors hover:text-blue-600">Tentang</a>
			<a href={resolve('/about/sekretariat')} class="transition-colors hover:text-blue-600"
				>Sekretariat</a
			>
			<a href={resolve('/admin')} class="transition-colors hover:text-blue-600" title="Admin">
				<KeyRound class="size-4" />
			</a>
		</div>
	</div>
</footer>
	</div>
{/if}