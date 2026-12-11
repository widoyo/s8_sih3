<script lang="ts">
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import {
		House, Wind, Waves, Droplets, Menu, X, Building2, Boxes,
		Info, Contact, Siren, User, ChevronDown, Database,
		LayoutDashboard, UserCircle, LogOut
	} from '@lucide/svelte';

	interface NavUser {
		name?: string | null;
		username?: string | null;
		role?: string | null;
	}

	interface Props {
		peringatanCuacaAktif?: { teks: string; waktuPeringatan: string | Date } | null;
		user?: NavUser | null;
	}

	let { peringatanCuacaAktif = null, user = null }: Props = $props();

	let mobileMenuOpen = $state(false);
	let openDropdown = $state<'about' | 'ews' | 'user' | null>(null);
	let hasScrolled = $state(false);

	const isHomePage = $derived(page.url.pathname === resolve('/'));
	const isMangoNav = $derived(isHomePage && !hasScrolled);
	const hasWarning = $derived(!!peringatanCuacaAktif);
	const currentUser = $derived(user ?? (page.data?.user as NavUser | null) ?? null);
	const isPetugas = $derived(currentUser?.role === 'petugas');
	const displayName = $derived(currentUser?.name || currentUser?.username || 'Akun');

	const navLinks = [
		{ href: resolve('/#top'), label: 'Home', icon: House, color: 'text-blue-600', reload: true },
		{ href: resolve('/#hidrologi'), label: 'Hidrologi', icon: Waves, color: 'text-cyan-500' },
		{ href: resolve('/#hidrometeorologi'), label: 'Hidrometeorologi', icon: Wind, color: 'text-sky-500' },
		{ href: resolve('/#hidrogeologi'), label: 'Hidrogeologi', icon: Droplets, color: 'text-blue-600' }
	];

	const aboutLinks = [
		{ href: resolve('/about'), label: 'Portal SIH3 MSBL', icon: Boxes, color: 'text-blue-600' },
		{ href: resolve('/about/lembaga'), label: 'Lembaga Pengelola', icon: Building2, color: 'text-cyan-600' },
		{ href: resolve('/about/sekretariat'), label: 'Sekretariat', icon: Contact, color: 'text-emerald-600' }
	];

	const updateScroll = () => (hasScrolled = isHomePage && window.scrollY > 80);
	$effect(updateScroll);

	const closeAll = () => {
		mobileMenuOpen = false;
		openDropdown = null;
	};

	const toggleDropdown = (name: 'about' | 'ews' | 'user') => {
		openDropdown = openDropdown === name ? null : name;
		if (openDropdown) mobileMenuOpen = false;
	};

	onMount(() => {
		const onClick = (e: MouseEvent) => {
			if (openDropdown && !e.composedPath().some((n) => n instanceof Element && n.hasAttribute('data-nav-dropdown'))) {
				openDropdown = null;
			}
		};
		const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeAll();
		document.addEventListener('click', onClick);
		document.addEventListener('keydown', onKey);
		return () => {
			document.removeEventListener('click', onClick);
			document.removeEventListener('keydown', onKey);
		};
	});

	const linkCls = $derived(isMangoNav ? 'text-white hover:bg-white/15' : 'text-gray-800 hover:bg-gray-100');
</script>

<svelte:window onscroll={updateScroll} />

<nav class="sticky top-0 z-50 w-full shadow-md backdrop-blur-md transition-colors {isHomePage ? (isMangoNav ? 'bg-[#F7A800]' : 'bg-white') : 'border-b border-gray-200 bg-white/95'}">
	<div class="flex h-16 w-full items-center justify-between px-4 sm:px-6 lg:px-8">
		<!-- Desktop Menu -->
		<div class="hidden w-full items-center md:flex">
			<div class="flex flex-1 items-center justify-center space-x-1 text-base">
				{#each navLinks as item (item.href)}
					{@const Icon = item.icon}
					<a href={item.href} data-sveltekit-reload={item.reload ? true : undefined} onclick={closeAll} class="inline-flex items-center gap-2 rounded-lg px-3 py-2 transition-colors {linkCls}">
						<Icon class="size-4 {isMangoNav ? 'text-white' : item.color}" />
						<span>{item.label}</span>
					</a>
				{/each}

				<!-- Dropdown Tentang -->
				<div class="relative" data-nav-dropdown="about">
					<button type="button" aria-expanded={openDropdown === 'about'} onclick={() => toggleDropdown('about')} class="inline-flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 transition-colors {linkCls}">
						<Info class="pointer-events-none size-4 {isMangoNav ? 'text-white' : 'text-blue-600'}" />
						<span>Tentang</span>
					</button>

					{#if openDropdown === 'about'}
						<ul class="absolute left-0 z-[60] mt-2 w-60 divide-y divide-gray-200 rounded-lg border border-gray-200 bg-white p-1.5 text-gray-800 shadow-xl">
							{#each aboutLinks as item (item.href)}
								{@const Icon = item.icon}
								<li class="py-0.5">
									<a href={item.href} onclick={closeAll} class="flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors hover:bg-gray-100">
										<Icon class="size-4 {item.color}" />
										<span>{item.label}</span>
									</a>
								</li>
							{/each}
						</ul>
					{/if}
				</div>
			</div>

			<!-- Kanan Desktop: EWS + User -->
			<div class="flex items-center gap-2">
				<div class="relative" data-nav-dropdown="ews">
					<button
						type="button"
						aria-expanded={openDropdown === 'ews'}
						onclick={() => toggleDropdown('ews')}
						class="inline-flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 transition-colors {hasWarning ? (isMangoNav ? 'animate-pulse bg-white/15 text-white' : 'animate-pulse bg-red-50 text-red-600') : linkCls}"
					>
						<Siren class="pointer-events-none size-4 {hasWarning ? (isMangoNav ? 'text-white' : 'text-red-600') : isMangoNav ? 'text-white' : 'text-blue-600'}" />
						<span class="font-semibold">EWS</span>
						{#if hasWarning}
							<span class="inline-flex size-4 items-center justify-center rounded-full bg-red-600 text-[10px] font-bold text-white">!</span>
						{/if}
					</button>

					{#if openDropdown === 'ews'}
						<div class="absolute right-0 z-[60] mt-3 w-80 rounded-lg border border-gray-200 bg-white p-4 text-gray-800 shadow-xl sm:w-[28rem]">
							{#if peringatanCuacaAktif}
								<div class="flex items-start gap-3">
									<Siren class="mt-1 size-5 shrink-0 text-red-600" />
									<div class="w-full">
										<h3 class="mb-1 flex items-center gap-2 text-sm font-bold text-red-700">
											Peringatan Dini Aktif
											<span class="rounded-full bg-red-600 px-2 py-0.5 text-[10px] font-semibold text-white">BARU</span>
										</h3>
										<p class="custom-scrollbar max-h-60 overflow-y-auto text-xs leading-relaxed whitespace-pre-wrap text-gray-700">{peringatanCuacaAktif.teks}</p>
										<p class="mt-3 mb-0 border-t border-gray-200 pt-2 text-right text-[10px] text-gray-500">
											Berlaku sejak: {new Date(peringatanCuacaAktif.waktuPeringatan).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}
										</p>
									</div>
								</div>
							{:else}
								<div class="flex flex-col items-center gap-1.5 py-4 text-center">
									<Siren class="size-8 text-gray-300" />
									<span class="text-sm font-medium text-gray-700">Tidak ada peringatan dini cuaca aktif.</span>
									<span class="text-xs text-gray-400">Kondisi cuaca terpantau aman.</span>
								</div>
							{/if}
						</div>
					{/if}
				</div>

				{#if currentUser}
					<div class="relative" data-nav-dropdown="user">
						<button
							type="button"
							aria-expanded={openDropdown === 'user'}
							onclick={() => toggleDropdown('user')}
							class="inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors {isMangoNav ? 'border-white/30 bg-white/15 text-white hover:bg-white/25' : 'border-gray-200 bg-gray-50 text-gray-800 hover:bg-gray-100'}"
						>
							<User class="pointer-events-none size-4 {isMangoNav ? 'text-white' : 'text-blue-600'}" />
							<span class="max-w-32 truncate">{displayName}</span>
							<ChevronDown class="pointer-events-none size-3.5 transition-transform {openDropdown === 'user' ? 'rotate-180' : ''}" />
						</button>

						{#if openDropdown === 'user'}
							<ul class="absolute right-0 z-[60] mt-2 w-56 rounded-lg border border-gray-200 bg-white p-1.5 text-sm text-gray-800 shadow-xl">
								<li class="border-b border-gray-100 px-3 py-2">
									<p class="mb-0 truncate text-xs font-bold text-gray-900">{displayName}</p>
									{#if currentUser.role}
										<p class="mb-0 text-[11px] text-gray-500 capitalize">{currentUser.role.replace('_', ' ')}</p>
									{/if}
								</li>
								<li class="pt-1">
									<a href={resolve(isPetugas ? '/m' : '/admin')} onclick={closeAll} class="flex items-center gap-2.5 rounded-md px-3 py-2 font-medium text-gray-700 hover:bg-gray-100">
										{#if isPetugas}
											<Database class="size-4 text-blue-600" /><span>Data</span>
										{:else}
											<LayoutDashboard class="size-4 text-blue-600" /><span>Admin Panel</span>
										{/if}
									</a>
								</li>
								<li>
									<a href={resolve('/profile')} onclick={closeAll} class="flex items-center gap-2.5 rounded-md px-3 py-2 font-medium text-gray-700 hover:bg-gray-100">
										<UserCircle class="size-4 text-gray-500" /><span>Profile</span>
									</a>
								</li>
								<li class="mt-1 border-t border-gray-100 pt-1">
									<form method="POST" action="/logout">
										<button type="submit" class="flex w-full cursor-pointer items-center gap-2.5 rounded-md px-3 py-2 text-left font-medium text-red-600 hover:bg-red-50">
											<LogOut class="size-4" /><span>Logout</span>
										</button>
									</form>
								</li>
							</ul>
						{/if}
					</div>
				{/if}
			</div>
		</div>

		<!-- Mobile Header -->
		<div class="flex w-full items-center justify-between md:hidden">
			<span class="text-base font-bold {isMangoNav ? 'text-white' : 'text-gray-900'}">SIH3 MSBL</span>
			<div class="flex items-center gap-2" data-nav-dropdown="ews-mobile">
				<button
					type="button"
					onclick={() => toggleDropdown('ews')}
					class="flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm {hasWarning ? (isMangoNav ? 'animate-pulse border border-white/30 bg-white/15 font-bold text-white' : 'animate-pulse border border-red-200 bg-red-50 font-bold text-red-700') : isMangoNav ? 'text-white/90' : 'text-gray-700'}"
				>
					<Siren class="pointer-events-none size-4 {hasWarning && !isMangoNav ? 'text-red-600' : ''}" />
					<span>EWS</span>
					{#if hasWarning}
						<span class="inline-flex size-4 items-center justify-center rounded-full bg-red-600 text-[10px] font-bold text-white">!</span>
					{/if}
				</button>
				<button
					type="button"
					onclick={() => { mobileMenuOpen = !mobileMenuOpen; if (mobileMenuOpen) openDropdown = null; }}
					class="inline-flex size-9 cursor-pointer items-center justify-center rounded-lg {isMangoNav ? 'text-white hover:bg-white/15' : 'text-gray-700 hover:bg-gray-100'}"
					aria-label="Toggle Menu"
				>
					{#if mobileMenuOpen}<X class="size-5" />{:else}<Menu class="size-5" />{/if}
				</button>
			</div>
		</div>
	</div>

	<!-- Panel EWS Mobile -->
	{#if openDropdown === 'ews'}
		<div data-nav-dropdown="ews-panel-mobile" class="border-t border-gray-200 bg-white px-4 py-3 text-gray-800 shadow-lg md:hidden">
			{#if peringatanCuacaAktif}
				<div class="flex items-start gap-3">
					<Siren class="mt-0.5 size-5 shrink-0 text-red-600" />
					<div class="w-full">
						<h3 class="mb-1 flex items-center gap-2 text-sm font-bold text-red-700">
							Peringatan Dini Aktif <span class="rounded-full bg-red-600 px-2 py-0.5 text-[10px] font-semibold text-white">BARU</span>
						</h3>
						<p class="custom-scrollbar max-h-48 overflow-y-auto text-xs leading-relaxed whitespace-pre-wrap text-gray-700">{peringatanCuacaAktif.teks}</p>
					</div>
				</div>
			{:else}
				<div class="flex items-center gap-2 py-2 text-xs text-gray-600">
					<Siren class="size-4 text-gray-400" />
					<span>Tidak ada peringatan dini cuaca aktif. Kondisi terpantau aman.</span>
				</div>
			{/if}
		</div>
	{/if}

	<!-- Mobile Drawer -->
	{#if mobileMenuOpen}
		<div class="space-y-1 border-t px-4 py-3 md:hidden {isMangoNav ? 'border-white/20 bg-[#F7A800] text-white' : 'border-gray-200 bg-white text-gray-800'}">
			{#each navLinks as item (item.href)}
				{@const Icon = item.icon}
				<a href={item.href} data-sveltekit-reload={item.reload ? true : undefined} onclick={closeAll} class="flex items-center gap-3 rounded-lg px-3 py-2 {linkCls}">
					<Icon class="size-5 {isMangoNav ? 'text-white' : item.color}" /><span>{item.label}</span>
				</a>
			{/each}

			<div class="border-t pt-2 {isMangoNav ? 'border-white/20' : 'border-gray-200'}">
				<p class="mb-1 flex items-center gap-3 px-3 py-1.5 text-sm font-semibold {isMangoNav ? 'text-white/90' : 'text-gray-500'}">
					<Info class="size-5 {isMangoNav ? 'text-white' : 'text-blue-600'}" />Tentang
				</p>
				{#each aboutLinks as item (item.href)}
					{@const Icon = item.icon}
					<a href={item.href} onclick={closeAll} class="flex items-center gap-3 rounded-lg px-6 py-2 {linkCls}">
						<Icon class="size-5 {isMangoNav ? 'text-white' : item.color}" /><span>{item.label}</span>
					</a>
				{/each}
			</div>

			{#if currentUser}
				<div class="border-t pt-2 {isMangoNav ? 'border-white/20' : 'border-gray-200'}">
					<p class="mb-1 flex items-center gap-3 px-3 py-1.5 text-sm font-semibold {isMangoNav ? 'text-white/90' : 'text-gray-500'}">
						<User class="size-5 {isMangoNav ? 'text-white' : 'text-blue-600'}" />{displayName}
					</p>
					<a href={resolve(isPetugas ? '/m' : '/admin')} onclick={closeAll} class="flex items-center gap-3 rounded-lg px-6 py-2 {linkCls}">
						{#if isPetugas}
							<Database class="size-5 {isMangoNav ? 'text-white' : 'text-blue-600'}" /><span>Data</span>
						{:else}
							<LayoutDashboard class="size-5 {isMangoNav ? 'text-white' : 'text-blue-600'}" /><span>Admin Panel</span>
						{/if}
					</a>
					<a href={resolve('/profile')} onclick={closeAll} class="flex items-center gap-3 rounded-lg px-6 py-2 {linkCls}">
						<UserCircle class="size-5 {isMangoNav ? 'text-white' : 'text-gray-600'}" /><span>Profile</span>
					</a>
					<form method="POST" action="/logout" class="px-3 pt-1">
						<button type="submit" class="flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-left font-medium {isMangoNav ? 'bg-white/15 text-white hover:bg-white/25' : 'text-red-600 hover:bg-red-50'}">
							<LogOut class="size-5" /><span>Logout</span>
						</button>
					</form>
				</div>
			{/if}
		</div>
	{/if}
</nav>

<style>
	.custom-scrollbar::-webkit-scrollbar { width: 4px; }
	.custom-scrollbar::-webkit-scrollbar-thumb { background-color: #cbd5e1; border-radius: 20px; }
</style>