<script lang="ts">
	import type { ActionData } from './$types';
	import { resolve } from '$app/paths';

	let { form }: { form: ActionData } = $props();

	let username = $state('');
	let password = $state('');
	let isValid = $derived(username.trim().length >= 3 && password.length >= 4);
</script>

<div class="flex min-h-[calc(100vh-4rem)] items-center justify-center bg-gray-100 px-6 py-12 lg:px-16">
	<div class="flex w-full max-w-5xl flex-col items-center justify-between gap-12 lg:flex-row-reverse lg:gap-20">
		<!-- Bagian Teks Header / Branding -->
		<div class="space-y-4 text-center lg:flex-1 lg:text-left">
			<h1 class="text-4xl font-extrabold tracking-tight text-gray-900 sm:text-5xl lg:text-6xl">
				Login
			</h1>
			<p class="mx-auto max-w-md text-base leading-relaxed text-gray-600 sm:text-lg lg:mx-0">
				Masuk ke sistem pengelola data SIH3 MSBL untuk mengelola informasi hidrologi, hidrometeorologi,
				 dan hidrogeologi.
			</p>
		</div>

		<!-- Form Card -->
		<div class="w-full max-w-md shrink-0 rounded-2xl border border-gray-200 bg-white shadow-xl">
			<form method="POST" class="flex flex-col gap-4 p-8 sm:p-10">
				{#if form?.invalid}
					<div class="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
						<span>{form.message}</span>
					</div>
				{/if}

				<fieldset class="space-y-4 border-0 p-0">
					<div class="space-y-1.5">
						<label class="block text-sm font-medium text-gray-700" for="username">
							Username
						</label>
						<input
							id="username"
							name="username"
							type="text"
							class="form-control"
							placeholder="Masukkan username"
							bind:value={username}
						/>
					</div>

					<div class="space-y-1.5">
						<label class="block text-sm font-medium text-gray-700" for="password">
							Password
						</label>
						<input
							id="password"
							name="password"
							type="password"
							class="form-control"
							placeholder="Masukkan password"
							bind:value={password}
						/>
					</div>

					<button type="submit" class="btn btn-primary mt-4 w-full" disabled={!isValid}>
						Login
					</button>
				</fieldset>

				<div class="pt-1">
					<a
						href={resolve('/')}
						class="text-sm text-gray-600 transition-colors duration-200 hover:text-blue-600 hover:underline"
					>
						ke Beranda
					</a>
				</div>
			</form>
		</div>
	</div>
</div>