import { db } from './index'; // Sesuaikan path ke koneksi database Drizzle Anda
import { lembaga, user } from './schema';
import { hashPassword } from '../auth'; // Pastikan path ini sesuai dengan lokasi file auth.ts


async function seed() {
	console.log('🌱 Memulai proses seeding...');

	// 1. Seed Data Lembaga
	const [lembagaA] = await db
		.insert(lembaga)
		.values({
			nama: 'Balai Besar Wilayah Sungai Sumatera VIII',
			alamat: 'Jl. Sukarno Hatta No. 12',
			desaKelurahan: 'Kerten',
			kecamatan: 'Laweyan',
			kabupatenKota: 'Kota Palembang',
			telp: '0'
		})
		.returning();
	const [lembagaB] = await db
		.insert(lembaga)
		.values({
			nama: 'Dinas Pengelola Sumber Daya Air Prov Sumatera Selatan',
			alamat: 'Jl. Pemuda No. 12',
			desaKelurahan: 'Kerten',
			kecamatan: 'Laweyan',
			kabupatenKota: 'Kota Palembang',
			telp: '0'
		})
		.returning();

	console.log('✅ Data Lembaga berhasil dibuat.');

	// 2. Seed Data Users
	await db.insert(user).values([
		{
			username: 'superadmin',
			passwordHash: hashPassword('Admin123'),
			lembagaId: null // Super Admin tidak terikat lembaga khusus
		},
        {
            username: 'admin_bbwss8',
            passwordHash: hashPassword('Admin123'),
            lembagaId: lembagaA.id // Terhubung ke lembaga yang baru dibuat
        },
		{
			username: 'admin_dpsda',
			passwordHash: hashPassword('Tenant123'),
			lembagaId: lembagaB.id // Terhubung ke lembaga yang baru dibuat
		}
	]);

	console.log('✅ Data User berhasil dibuat.');
	console.log('🚀 Seeding selesai!');
}

seed().catch((err) => {
	console.error('❌ Gagal melakukan seeding:', err);
	process.exit(1);
});