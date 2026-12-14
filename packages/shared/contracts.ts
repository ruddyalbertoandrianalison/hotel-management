import { z } from 'zod';
export const roles = ['administrateur','direction','reception','personnel'] as const;
export const roleSchema = z.enum(roles);
export type Role = z.infer<typeof roleSchema>;
export const healthSchema = z.object({ status: z.literal('ok'), stage: z.literal('G0'), database: z.literal('ok') });
