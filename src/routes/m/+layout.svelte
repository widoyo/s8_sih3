<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { User, LogOut } from '@lucide/svelte';

	let { children, data } = $props();

	const isProfilePage = $derived(page.url.pathname === resolve('/m/profile'));
</script>

<div class="flex min-h-screen flex-col bg-gray-100 text-gray-800">
	<!-- Top Bar Minimal Khusus Petugas -->
	<header class="sticky top-0 z-40 border-b border-gray-200 bg-white shadow-xs">
		<div class="mx-auto flex h-14 max-w-screen-md items-center justify-between px-4">
			<!-- Kiri: Identitas Portal Petugas -->
			<a href={resolve('/m')} class="flex items-center gap-2.5 text-gray-900">
				<div class="leading-tight">
					<div class="text-sm text-gray-500">Petugas</div>
					{#if data?.petugas?.pos}
						<div class="max-w-44 truncate">
							{data.petugas.pos.nama}
						</div>
					{/if}
				</div>
			</a>

			<!-- Kanan: Hanya Profil & Logout -->
			<div class="flex items-center gap-2">
				<a
					href={resolve('/m/profile')}
					aria-label="Profil Petugas"
					class="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors {isProfilePage
						? 'border-blue-200 bg-blue-50 text-blue-700'
						: 'border-gray-200 bg-white text-gray-700 hover:bg-gray-100 hover:text-gray-900'}"
				>
					<User class="size-4 text-blue-600" />
					<span class="max-w-28 truncate">{data?.petugas?.fullName ?? 'Profil'}</span>
				</a>

				<form method="POST" action="/logout?/logout">
					<button
						type="submit"
						aria-label="Logout"
						class="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-600 transition-colors hover:bg-red-100"
					>
						<LogOut class="size-4" />
						<span>Logout</span>
					</button>
				</form>
			</div>
		</div>
	</header>

	<!-- Konten Halaman Petugas -->
	<main class="mx-auto w-full max-w-screen-md flex-1 p-0">
		{@render children()}
	</main>
</div>