import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff } from 'lucide-react';
import { useId, useMemo, useState, type InputHTMLAttributes, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { useLang } from '../../hooks/useLang';
import { Button } from '../common/ui';

export interface Option { value: string; label: string }
export interface Field {
  k: string;
  type?: 'text' | 'number' | 'date' | 'textarea' | 'select' | 'photo' | 'tel' | 'email' | 'password';
  options?: Option[];
  optional?: boolean;
  /** Translation key to use instead of `f.<k>`. */
  label?: string;
  /** Show this field only when field `k` has this value. */
  showIf?: { k: string; value: string };
}

/** Validation messages are stored as translation keys. */
export function schemaFor(fields: Field[]) {
  const shape: Record<string, z.ZodType> = {};
  for (const f of fields) {
    let rule: z.ZodString = z.string();
    if (!f.optional && !f.showIf) rule = rule.trim().min(1, 'errors.required');
    let checked: z.ZodType = rule;
    if (f.type === 'number') checked = rule.refine((v) => v === '' || (Number.isFinite(Number(v)) && Number(v) >= 0), 'errors.number');
    if (f.type === 'tel') checked = rule.refine((v) => v === '' || /^\d{10}$/.test(v), 'errors.phone');
    if (f.type === 'email') checked = rule.refine((v) => v === '' || z.email().safeParse(v).success, 'errors.email');
    shape[f.k] = checked;
  }
  return z.object(shape).superRefine((values: Record<string, unknown>, ctx) => {
    for (const f of fields) {
      if (f.showIf && !f.optional && values[f.showIf.k] === f.showIf.value && !String(values[f.k] ?? '').trim()) ctx.addIssue({ code: 'custom', path: [f.k], message: 'errors.required' });
    }
  });
}

export function FieldShell({ label, error, children, id }: { label: string; error?: string; children: ReactNode; id: string }) {
  const { t } = useLang();
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-semibold">{label}</label>
      {children}
      {error && <p id={`${id}-error`} role="alert" className="mt-1 text-sm text-danger">{t(error)}</p>}
    </div>
  );
}

export function PasswordInput(props: InputHTMLAttributes<HTMLInputElement> & { ref?: React.Ref<HTMLInputElement> }) {
  const { t } = useLang();
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input {...props} type={show ? 'text' : 'password'} className="input pr-12" />
      <button type="button" onClick={() => setShow((s) => !s)} aria-label={t(show ? 'auth.hidePassword' : 'auth.showPassword')} className="absolute inset-y-0 right-0 px-3 text-muted hover:text-ink">
        {show ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
      </button>
    </div>
  );
}

/** Shrinks a chosen image so it is quick to send and store. */
export function readPhoto(file: File, max = 480): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = img.width * scale;
      canvas.height = img.height * scale;
      canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/jpeg', 0.7));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('badImage')); };
    img.src = url;
  });
}

interface Props {
  fields: Field[];
  initial?: Record<string, unknown>;
  submitLabel?: string;
  onSubmit: (values: Record<string, any>) => Promise<unknown> | unknown;
  onCancel?: () => void;
}

export function FormBuilder({ fields, initial, submitLabel, onSubmit, onCancel }: Props) {
  const { t, tx } = useLang();
  const prefix = useId();
  const schema = useMemo(() => schemaFor(fields), [fields]);
  const defaults = Object.fromEntries(fields.map((f) => [f.k, initial?.[f.k] == null ? '' : typeof initial[f.k] === 'object' ? tx(initial[f.k] as any) : String(initial[f.k])]));
  const { register, handleSubmit, setValue, watch, formState: { errors, isSubmitting } } = useForm<Record<string, string>>({ resolver: zodResolver(schema) as any, defaultValues: defaults });

  return (
    <form noValidate className="grid gap-4 sm:grid-cols-2" onSubmit={handleSubmit(async (values) => {
      const out: Record<string, unknown> = {};
      for (const f of fields) {
        if (f.showIf && values[f.showIf.k] !== f.showIf.value) continue;
        const value = values[f.k] ?? '';
        const before = initial?.[f.k];
        // Keep the three-language sample text if the user did not change it.
        if (before && typeof before === 'object' && value === tx(before as any)) continue;
        out[f.k] = f.type === 'number' ? Number(value || 0) : value.trim();
      }
      await onSubmit(out);
    })}>
      {fields.filter((f) => !f.showIf || watch(f.showIf.k) === f.showIf.value).map((f) => {
        const id = `${prefix}-${f.k}`;
        const error = errors[f.k]?.message as string | undefined;
        const a11y = { id, 'aria-invalid': !!error, 'aria-describedby': error ? `${id}-error` : undefined };
        const wide = f.type === 'textarea' || f.type === 'photo';
        return (
          <div key={f.k} className={wide ? 'sm:col-span-2' : ''}>
            <FieldShell id={id} label={`${t(f.label ?? `f.${f.k}`)}${f.optional ? ` (${t('common.optional')})` : ''}`} error={error}>
              {f.type === 'select' ? (
                <select {...a11y} {...register(f.k)} className="input">
                  <option value="">{t('common.select')}</option>
                  {f.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              ) : f.type === 'textarea' ? (
                <textarea {...a11y} {...register(f.k)} rows={3} className="input" />
              ) : f.type === 'photo' ? (
                <div className="flex items-center gap-3">
                  <input {...a11y} type="file" accept="image/*" className="input" onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (file) setValue(f.k, await readPhoto(file).catch(() => ''), { shouldValidate: true });
                  }} />
                  {watch(f.k) && <img src={watch(f.k)} alt={t(`f.${f.k}`)} className="size-14 rounded-lg object-cover" />}
                </div>
              ) : (
                <input {...a11y} {...register(f.k)} type={f.type === 'number' || f.type === 'tel' ? 'text' : f.type ?? 'text'} inputMode={f.type === 'number' ? 'decimal' : f.type === 'tel' ? 'numeric' : undefined} className="input" />
              )}
            </FieldShell>
          </div>
        );
      })}
      <div className="flex justify-end gap-2 sm:col-span-2">
        {onCancel && <Button variant="secondary" onClick={onCancel}>{t('common.cancel')}</Button>}
        <Button type="submit" loading={isSubmitting}>{submitLabel ?? t('common.save')}</Button>
      </div>
    </form>
  );
}
