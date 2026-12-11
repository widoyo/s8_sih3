import { fail, redirect } from '@sveltejs/kit';
import type { PageServerLoad, Actions } from './$types';
import { db } from '$lib/server/db';
import { lembaga, das, userLogs, pos } from '$lib/server/db/schema';
import { eq, desc, and } from 'drizzle-orm';

export const load: PageServerLoad = async ({ locals }) => {
    if (!locals.user) {
        throw redirect(303, '/admin/login');
    }

    const user = locals.user;

    // Menentukan filter berdasarkan lembagaId milik user (jika bukan admin/superadmin)
    const userLembagaId = user.lembagaId ? Number(user.lembagaId) : null;
    const whereClause = userLembagaId ? eq(pos.lembagaId, userLembagaId) : undefined;

    // Ambil daftar pos dengan klausa where jika user terikat pada suatu lembaga
    const posList = await db
        .select({
            id: pos.id,
            nama: pos.nama,
            kode: pos.kode,
            tipe: pos.tipe,
            lat: pos.latitude,
            lon: pos.longitude,
            elevasi: pos.elevasi,
            status: pos.alertStatus,
            lembagaNama: lembaga.nama,
            dasNama: das.nama,
            lembagaId: pos.lembagaId,
            dasId: pos.dasId
        })
        .from(pos)
        .leftJoin(lembaga, eq(pos.lembagaId, lembaga.id))
        .leftJoin(das, eq(pos.dasId, das.id))
        .where(whereClause)
        .orderBy(desc(pos.id));

    // Referensi lembaga (jika user lembaga, kunci daftar opsi hanya ke lembaganya saja)
    const refLembaga = userLembagaId
        ? await db
              .select({ id: lembaga.id, nama: lembaga.nama })
              .from(lembaga)
              .where(eq(lembaga.id, userLembagaId))
        : await db.select({ id: lembaga.id, nama: lembaga.nama }).from(lembaga);

    const refDas = await db.select({ id: das.id, nama: das.nama }).from(das);

    return {
        posList,
        refLembaga,
        refDas,
        userLembagaId // Dikirim ke frontend agar dapat dikunci nilainya di form modal
    };
};

export const actions: Actions = {
    savePos: async ({ request, locals, getClientAddress }) => {
        if (!locals.user) {
            return fail(401, { message: 'Tidak terotorisasi' });
        }

        const user = locals.user;
        const userLembagaId = user.lembagaId ? Number(user.lembagaId) : null;

        const formData = await request.formData();
        const idStr = formData.get('id')?.toString();
        const nama = formData.get('nama')?.toString().trim();
        const kode = formData.get('kode')?.toString().trim();
        const tipe = formData.get('tipe')?.toString();
        const latStr = formData.get('lat')?.toString();
        const lonStr = formData.get('lon')?.toString();
        const elevasiStr = formData.get('elevasi')?.toString();
        const status = formData.get('status')?.toString() || 'AKTIF';
        const lembagaIdInput = formData.get('lembagaId')?.toString();
        const dasIdStr = formData.get('dasId')?.toString();
        const dasId = dasIdStr ? Number(dasIdStr) : null;

        if (
            !nama ||
            !kode ||
            !tipe ||
            !latStr ||
            !lonStr
        ) {
            return fail(400, {
                success: false,
                message: 'Nama, Kode, Tipe, Latitude, dan Longitude wajib diisi.'
            });
        }

        if (dasId !== null && (!Number.isSafeInteger(dasId) || dasId <= 0)) {
            return fail(400, {
                success: false,
                message: 'DAS yang dipilih tidak valid.'
            });
        }


        // Paksa lembagaId menggunakan ID milik user jika user memiliki batasan lembaga
        const targetLembagaId = userLembagaId
            ? userLembagaId
            : lembagaIdInput
              ? parseInt(lembagaIdInput, 10)
              : null;

        const payload = {
            nama,
            kode,
            tipe,
            latitude: parseFloat(latStr),
            longitude: parseFloat(lonStr),
            elevasi: elevasiStr ? parseFloat(elevasiStr) : null,
            alertStatus: status,
            lembagaId: targetLembagaId,
            dasId
        };

        if (idStr) {
            // Update Pos (Cek keamanan: pastikan pos tersebut memang milik lembaganya)
            const id = parseInt(idStr, 10);

            if (userLembagaId) {
                const existing = await db
                    .select({ id: pos.id })
                    .from(pos)
                    .where(and(eq(pos.id, id), eq(pos.lembagaId, userLembagaId)));

                if (existing.length === 0) {
                    return fail(403, {
                        success: false,
                        message: 'Anda tidak memiliki hak untuk mengubah pos ini.'
                    });
                }
            }


            await db.update(pos).set(payload).where(eq(pos.id, id));

            await db.insert(userLogs).values({
                userId: String(user.id),
                action: 'UPDATE_POS',
                details: `Memperbarui pos hidrologi #${id} (${nama})`,
                ipAddress: getClientAddress()
            });

            return { success: true, message: `Pos "${nama}" berhasil diperbarui.` };
        } else {

            // Create Pos Baru
            const inserted = await db
                .insert(pos)
                .values(payload)
                .returning({ id: pos.id });

            await db.insert(userLogs).values({
                userId: String(user.id),
                action: 'CREATE_POS',
                details: `Menambahkan pos hidrologi baru #${inserted[0].id} (${nama})`,
                ipAddress: getClientAddress()
            });

            return { success: true, message: `Pos baru "${nama}" berhasil ditambahkan.` };
        }
    }
};