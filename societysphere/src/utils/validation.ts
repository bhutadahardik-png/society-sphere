import { z } from 'zod';


/** Error messages are translation keys. */
export const registerSchema = z
  .object({
    name: z.string().trim().min(2, 'errors.name'),
    email: z.email('errors.email'),
    phone: z.string().regex(/^\d{10}$/, 'errors.phone'),
    password: z.string().min(8, 'errors.password').regex(/[A-Z]/, 'errors.password').regex(/\d/, 'errors.password'),
    confirm: z.string().min(1, 'errors.required'),
    role: z.enum(['resident', 'treasurer', 'committee', 'watchman']),
    society: z.string().trim().min(1, 'errors.required'),
    wing: z.string(),
    flat: z.string().trim(),
    residentType: z.string(),
    terms: z.boolean().refine(Boolean, 'errors.terms'),
  })
  .superRefine((d, ctx) => {
    if (d.password !== d.confirm) ctx.addIssue({ code: 'custom', path: ['confirm'], message: 'errors.mismatch' });
    if (d.role !== 'resident') return;
    if (!d.wing) ctx.addIssue({ code: 'custom', path: ['wing'], message: 'errors.required' });
    if (!/^[1-8]0[1-4]$/.test(d.flat)) ctx.addIssue({ code: 'custom', path: ['flat'], message: 'errors.flat' });
  });

export type RegisterValues = z.input<typeof registerSchema>;
