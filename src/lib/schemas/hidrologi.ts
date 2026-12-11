import { z } from 'zod';

export const awsManualPayloadSchema = z.object({
    suhuMin: z.number().min(-10).max(50),
    suhuMax: z.number().min(-10).max(60),
    kelembaban: z.number().min(0).max(100),
    arahAngin: z.number().min(0).max(360),
    kecepatanAngin: z.number().min(0),
    radiasiMatahari: z.number().min(0),
    lamaPenyinaran: z.number().min(0).max(24),
    penguapan: z.number().min(0),
});
export type AwsManualPayload = z.infer<typeof awsManualPayloadSchema>;

const baseManualSchema = z.object({
    posId: z.string().uuid(),
    sampling: z.coerce.date(),
    catatan: z.string().optional(),
    fotoUrl: z.string().url().optional(),
});

export const inputArrSchema = baseManualSchema.extend({
    jamPengamatan: z.null().optional(),
    rainfall: z.number().min(0, "Curah hujan tidak boleh negatif"),
});

export const inputAwlrSchema = baseManualSchema.extend({
    jamPengamatan: z.enum(['07:00', '12:00', '17:00']),
    waterLevel: z.number(),
});

export const inputAwsSchema = baseManualSchema.extend({
    jamPengamatan: z.null().optional(),
    rainfall: z.number().min(0, "Curah hujan tidak boleh negatif"),
    awsData: awsManualPayloadSchema,
});

export const registerSchema = z.object({
    username: z.string().min(3).max(20),
    password: z.string().min(4),
    confirmPassword: z.string()
}).refine((data) => data.password === data.confirmPassword, {
    message: "Password tidak cocok",
    path: ["confirmPassword"]
});

export const loginSchema = z.object({
    username: z.string().min(1),
    password: z.string().min(1),
});

export const rawDataPointSchema = z.object({
    t: z.string(), // ISO timestamp
    v: z.number().nullable(),
    q: z.enum(['ok', 'spike', 'flatline', 'gap', 'out_of_range', 'frozen', 'suspect'])
});
export type RawDataPoint = z.infer<typeof rawDataPointSchema>;

