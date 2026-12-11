<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import {
		MapPin,
		Layers,
		FileText,
		Activity,
		ClipboardList,
		Users,
		LogOut,
		Menu,
		X,
		ChevronLeft,
		ChevronRight,
		Database
	} from '@lucide/svelte';

	let { children } = $props();
	let sidebarMinimized = $state(false);
	let mobileDrawerOpen = $state(false);

	const navItems = [
		{ href: resolve('/admin/m'), label: 'Data Hidrologi', icon: Database },
		{ href: resolve('/admin/petugas'), label: 'Petugas Pos', icon: Users },
		{ href: resolve('/admin/pos'), label: 'Pos Hidrologi', icon: MapPin },
		{ href: resolve('/admin/klaster'), label: 'Klaster', icon: Layers },
		{ href: resolve('/admin/perijinan'), label: 'Perijinan', icon: FileText },
		{ href: resolve('/admin/scraper-logs'), label: 'Aktifitas Scraper', icon: Activity },
		{ href: resolve('/admin/logs'), label: 'Aktifitas Admin', icon: ClipboardList },
		{ href: resolve('/admin/user'), label: 'User', icon: Users }
	];

	const closeMobile = () => (mobileDrawerOpen = false);
	const isActive = (href: string) =>
		page.url.pathname === href || page.url.pathname.startsWith(`${href}/`);
</script>

<svelte:window onkeydown={(e) => e.key === 'Escape' && mobileDrawerOpen && closeMobile()} />

<div class="flex min-h-screen bg-gray-100 text-gray-800">
	<!-- Backdrop Mobile (< md) -->
	{#if mobileDrawerOpen}
		<button
			type="button"
			class="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-xs transition-opacity md:hidden"
			aria-label="Tutup sidebar"
			onclick={closeMobile}
		></button>
	{/if}

	<!-- Sidebar Aside: Fixed di Mobile (Drawer) & Sticky Setinggi Layar (h-screen) di Desktop -->
	<aside
		class="fixed inset-y-0 left-0 z-50 flex h-dvh w-60 shrink-0 flex-col border-r border-gray-200 bg-white transition-all duration-200 md:sticky md:top-0 md:h-screen md:translate-x-0 {mobileDrawerOpen
			? 'translate-x-0 shadow-xl'
			: '-translate-x-full'} {sidebarMinimized ? 'md:w-20' : 'md:w-60'}"
	>
		<!-- 1. Header Sidebar (Tetap di Atas) -->
		<div
			class="flex shrink-0 items-center border-b border-gray-200 px-4 py-3.5 {sidebarMinimized
				? 'md:justify-center md:px-2'
				: 'justify-between'}"
		>
			<span class="text-base font-bold text-gray-900 {sidebarMinimized ? 'md:sr-only' : ''}">
				Panel Admin
			</span>

			<button
				type="button"
				class="inline-flex size-8 cursor-pointer items-center justify-center rounded-md text-gray-500 hover:bg-gray-100 hover:text-gray-800 md:hidden"
				aria-label="Tutup sidebar"
				onclick={closeMobile}
			>
				<X class="size-5" />
			</button>

			<button
				type="button"
				class="hidden size-8 cursor-pointer items-center justify-center rounded-md text-gray-500 hover:bg-gray-100 hover:text-gray-800 md:inline-flex"
				aria-label={sidebarMinimized ? 'Perbesar sidebar' : 'Minimalkan sidebar'}
				title={sidebarMinimized ? 'Perbesar sidebar' : 'Minimalkan sidebar'}
				aria-expanded={!sidebarMinimized}
				onclick={() => (sidebarMinimized = !sidebarMinimized)}
			>
				{#if sidebarMinimized}
					<ChevronRight class="size-5" />
				{:else}
					<ChevronLeft class="size-5" />
				{/if}
			</button>
		</div>

		<!-- 2. Area Menu Navigasi (Mengisi Sisa Ruang & Bisa Di-scroll Independen jika Menu Banyak) -->
		<nav aria-label="Menu Admin" class="flex-1 overflow-y-auto px-3 py-4">
			<ul class="space-y-1 text-sm font-medium">
				{#each navItems as item (item.href)}
					{@const Icon = item.icon}
					{@const active = isActive(item.href)}
					<li>
						<a
							href={item.href}
							onclick={closeMobile}
							aria-label={item.label}
							title={item.label}
							class="flex items-center gap-3 rounded-lg px-3 py-2.5 transition-colors {sidebarMinimized
								? 'md:justify-center md:px-2'
								: ''} {active
								? 'bg-blue-50 font-semibold text-blue-700'
								: 'text-gray-700 hover:bg-gray-100 hover:text-gray-900'}"
						>
							<Icon class="size-5 shrink-0" />
							<span class={sidebarMinimized ? 'md:hidden' : ''}>{item.label}</span>
						</a>
					</li>
				{/each}
			</ul>
		</nav>

		<!-- 3. Tombol Logout (Selalu Terkunci di Bawah Viewport Sidebar) -->
		<div class="shrink-0 border-t border-gray-200 bg-white p-3">
			<form method="POST" action="/logout?/logout">
				<button
					type="submit"
					aria-label="Logout"
					title="Logout"
					class="flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-red-600 transition-colors hover:bg-red-50 {sidebarMinimized
						? 'md:justify-center md:px-2'
						: 'justify-start'}"
				>
					<LogOut class="size-5 shrink-0" />
					<span class={sidebarMinimized ? 'md:hidden' : ''}>Logout</span>
				</button>
			</form>
		</div>
	</aside>

	<!-- Area Konten Utama -->
	<div class="flex min-w-0 flex-1 flex-col">
		<header class="sticky top-0 z-30 flex h-14 items-center border-b border-gray-200 bg-white px-4 md:hidden">
			<button
				type="button"
				aria-label="Buka sidebar"
				aria-expanded={mobileDrawerOpen}
				onclick={() => (mobileDrawerOpen = true)}
				class="inline-flex size-9 cursor-pointer items-center justify-center rounded-md text-gray-600 hover:bg-gray-100 hover:text-gray-900"
			>
				<Menu class="size-5" />
			</button>
			<span class="ml-2 text-sm font-bold text-gray-900">Panel Admin</span>
		</header>

		<main class="flex-1 p-4 md:p-6">
			{@render children()}
		</main>
	</div>
</div>