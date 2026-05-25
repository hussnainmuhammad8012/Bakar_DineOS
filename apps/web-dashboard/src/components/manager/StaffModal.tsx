'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { Modal } from '@/components/ui/Modal';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';

// ─── Validation schema (mirrors backend CreateUserSchema) ────────────────────
// ─── Validation schema (mirrors backend CreateUserSchema) ────────────────────
const staffSchema = z
  .object({
    full_name: z.string().min(3, 'Full name must be at least 3 characters'),
    display_name: z.string().min(2, 'Display/login name is required'),
    phone: z
      .string()
      .regex(/^03\d{9}$/, 'Must be a valid Pakistani number (e.g. 03001234567)'),
    email: z
      .string()
      .email('Must be a valid email address')
      .optional()
      .or(z.literal('')),
    role_keys: z.array(z.string()).min(1, 'Select at least one role'),
    /** "all" means no outlet restriction; a UUID array pins them to specific outlets. */
    outlet_scope: z.union([z.literal('all'), z.array(z.string())]),
    password: z
      .string()
      .optional()
      .or(z.literal('')),
    pin: z
      .string()
      .optional()
      .or(z.literal('')),
  })
  .superRefine((data, ctx) => {
    const hasPosRole = data.role_keys.some((r) =>
      ['cashier', 'waiter', 'kitchen', 'delivery', 'manager'].includes(r)
    );
    if (hasPosRole && (!data.pin || data.pin.trim() === '')) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'PIN is required for POS/terminal access',
        path: ['pin'],
      });
    } else if (data.pin && !/^\d{4}$/.test(data.pin)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'PIN must be exactly 4 digits',
        path: ['pin'],
      });
    }

    const needsAccount = data.role_keys.includes('manager') || data.email || data.password;
    if (needsAccount) {
      if (!data.email || data.email.trim() === '') {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Email is required for mobile/web app access',
          path: ['email'],
        });
      }
      if (!data.password || data.password.length < 6) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Password must be at least 6 characters',
          path: ['password'],
        });
      }
    }
  });


type StaffForm = z.infer<typeof staffSchema>;

// ─── Component ───────────────────────────────────────────────────────────────
export default function StaffModal({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  const qc = useQueryClient();

  const { data: outletsData } = useQuery({
    queryKey: ['outlets'],
    queryFn: () => apiClient.get<{ data: any[] }>('/outlets'),
  });

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm<StaffForm>({
    resolver: zodResolver(staffSchema),
    defaultValues: {
      role_keys: [],
      outlet_scope: 'all',
    },
  });

  const selectedRoles = watch('role_keys');
  const selectedOutlets = watch('outlet_scope');

  // ─── Mutations ───────────────────────────────────────────────────────────
  const createStaff = useMutation({
    mutationFn: (data: StaffForm) => {
      const payload: any = { ...data };
      if (!payload.pin || payload.pin.trim() === '') {
        delete payload.pin;
      }
      if (!payload.email || payload.email.trim() === '') {
        delete payload.email;
      }
      if (!payload.password || payload.password.trim() === '') {
        delete payload.password;
      }
      return apiClient.post('/users', payload);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['users'] });
      reset();
      onClose();
    },
  });

  // ─── Toggle helpers ───────────────────────────────────────────────────────
  const toggleRole = (role: string) => {
    const current = selectedRoles || [];
    if (current.includes(role)) {
      setValue('role_keys', current.filter((r) => r !== role));
    } else {
      setValue('role_keys', [...current, role]);
    }
  };

  const toggleOutlet = (id: string) => {
    // Normalise: treat 'all' as an empty selection internally
    const current = Array.isArray(selectedOutlets) ? selectedOutlets : [];
    if (current.includes(id)) {
      const updated = current.filter((o) => o !== id);
      // When every outlet is deselected, revert to "all" (no restriction)
      setValue('outlet_scope', updated.length === 0 ? 'all' : updated);
    } else {
      setValue('outlet_scope', [...current, id]);
    }
  };

  const isOutletSelected = (id: string) =>
    Array.isArray(selectedOutlets) && selectedOutlets.includes(id);

  const roles = ['manager', 'cashier', 'waiter', 'kitchen', 'delivery'];

  // ─── Render ───────────────────────────────────────────────────────────────
  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Add New Staff Member">
      {/*
        autocomplete="off" on the form prevents Chrome from injecting saved
        tenant login credentials into the display_name / password fields.
      */}
      <form
        autoComplete="off"
        onSubmit={handleSubmit((data) => createStaff.mutate(data))}
        className="space-y-4"
      >
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">Full Name</label>
            <input
              {...register('full_name')}
              className="input"
              placeholder="e.g. Ahmed Khan"
              autoComplete="off"
            />
            {errors.full_name && (
              <p className="error-msg">{errors.full_name.message}</p>
            )}
          </div>
          <div>
            <label className="label">
              Display Name{' '}
              <span className="text-slate-500 font-normal">(Login handle)</span>
            </label>
            <input
              {...register('display_name')}
              className="input"
              placeholder="e.g. ahmed_k"
              autoComplete="new-username"
            />
            {errors.display_name && (
              <p className="error-msg">{errors.display_name.message}</p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">Phone Number</label>
            <input
              {...register('phone')}
              className="input"
              placeholder="03001234567"
              autoComplete="off"
            />
            {errors.phone && (
              <p className="error-msg">{errors.phone.message}</p>
            )}
          </div>
          <div>
            <label className="label">
              Email Address{' '}
              <span className="text-slate-500 font-normal">(For mobile/web)</span>
            </label>
            <input
              {...register('email')}
              className="input"
              placeholder="name@example.com"
              autoComplete="off"
            />
            {errors.email && (
              <p className="error-msg">{errors.email.message}</p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">
              Login Password{' '}
              <span className="text-slate-500 font-normal">(Min 6 chars)</span>
            </label>
            <input
              {...register('password')}
              type="password"
              className="input"
              placeholder="••••••"
              autoComplete="new-password"
            />
            {errors.password && (
              <p className="error-msg">{errors.password.message}</p>
            )}
          </div>
          <div>
            <label className="label">
              POS Login PIN{' '}
              <span className="text-slate-500 font-normal">(4 digits)</span>
            </label>
            <input
              {...register('pin')}
              type="text"
              pattern="\d*"
              maxLength={4}
              inputMode="numeric"
              className="input"
              placeholder="1234"
              autoComplete="off"
            />
            {errors.pin && (
              <p className="error-msg">{errors.pin.message}</p>
            )}
          </div>
        </div>


        {/* ── Assigned Roles ─────────────────────────────────────────────── */}
        <div>
          <label className="label">Assigned Roles</label>
          <div className="flex flex-wrap gap-2">
            {roles.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => toggleRole(r)}
                className={`btn btn-sm capitalize ${
                  selectedRoles?.includes(r) ? 'btn-primary' : 'btn-outline'
                }`}
              >
                {r}
              </button>
            ))}
          </div>
          {errors.role_keys && (
            <p className="error-msg">{errors.role_keys.message}</p>
          )}
        </div>

        {/* ── Outlet Access ──────────────────────────────────────────────── */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="label mb-0">Access to Outlets</label>
            {selectedOutlets === 'all' && (
              <span className="text-xs text-brand-400 font-medium">
                All outlets (default)
              </span>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2 max-h-32 overflow-y-auto pr-2 scrollbar-thin">
            {outletsData?.data.map((o: any) => (
              <button
                key={o.id}
                type="button"
                onClick={() => toggleOutlet(o.id)}
                className={`flex items-center gap-2 rounded-lg border p-2 text-left text-xs transition-colors ${
                  isOutletSelected(o.id)
                    ? 'border-brand-500 bg-brand-500/10 text-brand-400'
                    : 'border-slate-700 bg-slate-900/50 text-slate-400'
                }`}
              >
                <div
                  className={`h-1.5 w-1.5 rounded-full ${
                    isOutletSelected(o.id) ? 'bg-brand-500' : 'bg-slate-700'
                  }`}
                />
                {o.name}
              </button>
            ))}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {selectedOutlets === 'all'
              ? 'Staff will have access to all outlets. Select specific outlets to restrict.'
              : `Restricted to ${(selectedOutlets as string[]).length} outlet(s).`}
          </p>
          {errors.outlet_scope && (
            <p className="error-msg">{errors.outlet_scope.message}</p>
          )}
        </div>

        {/* ── Actions ────────────────────────────────────────────────────── */}
        <div className="flex justify-end gap-3 pt-6 border-t border-slate-700/60">
          <button type="button" onClick={onClose} className="btn btn-ghost">
            Cancel
          </button>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={createStaff.isPending}
          >
            {createStaff.isPending ? 'Creating...' : 'Create Staff Member'}
          </button>
        </div>

        {/* Surface mutation errors to the user */}
        {createStaff.isError && (
          <p className="error-msg text-center">
            {(createStaff.error as any)?.message ?? 'Failed to create staff member.'}
          </p>
        )}
      </form>
    </Modal>
  );
}
