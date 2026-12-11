import path from 'node:path';
import { defineConfig } from 'tsup';


export default defineConfig({
	entry: [
		'scripts/fetch_bmkg_warning.ts',
		'scripts/prinus_listener.ts', 
		'scripts/btech_listener.ts', 
		'scripts/process_raw_logs.ts',
		'scripts/hgtech_fetch.ts',
		'scripts/backfill_rain.ts'
	],
	outDir: 'build/scripts',
	format: ['esm'],
	platform: 'node',
	target: 'node22',
	clean: false,
	alias: {
		'$lib': path.resolve(process.cwd(), 'src/lib')
	},
	banner: {
		js: `import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);`
	}
});
