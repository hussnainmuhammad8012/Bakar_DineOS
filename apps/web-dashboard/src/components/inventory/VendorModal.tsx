'use client';

import { useEffect } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { Modal } from '@/components/ui/Modal';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';

const vendorSchema = z.object({
  name: z.string().min(2, 'Vendor name is required'),
  contact_name: z.string().optional().nullable(),
  phone: z.string().optional().nullable(),
  email: z.string().optional().nullable().or(z.literal('')),
  address: z.string().optional().nullable(),
  ntn: z.string().optional().nullable(),
  payment_terms_days: z.coerce.number().min(0, 'Must be positive').optional().default(0),
});

type VendorForm = z.infer<typeof vendorSchema>;

export default function VendorModal({ isOpen, onClose, vendor }: { isOpen: boolean; onClose: () => void; vendor?: any }) {
  const qc = useQueryClient();
  const { register, handleSubmit, formState: { errors }, reset } = useForm<VendorForm>({
    resolver: zodResolver(vendorSchema) as any,
  });

  useEffect(() => {
    if (isOpen) {
      const defaults = {
        name: vendor?.name || '',
        contact_name: vendor?.contact_name || '',
        phone: vendor?.phone || '',
        email: vendor?.email || '',
        address: vendor?.address || '',
        ntn: vendor?.ntn || '',
        payment_terms_days: vendor?.payment_terms_days || 0,
      };
      reset(defaults as VendorForm);
    }
  }, [vendor, isOpen, reset]);

  const mutation = useMutation({
    mutationFn: (data: VendorForm) => 
      vendor?.id 
        ? apiClient.patch(`/inventory/vendors/${vendor.id}`, data)
        : apiClient.post('/inventory/vendors', data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['inventory', 'vendors'] });
      reset();
      onClose();
    },
  });

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={vendor ? 'Edit Vendor' : 'Add New Vendor'}>
      <form onSubmit={handleSubmit(data => mutation.mutate(data))} className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div className="col-span-2">
            <label className="label">Vendor / Company Name</label>
            <input {...register('name')} className="input" placeholder="Metro Cash & Carry" />
            {errors.name && <p className="error-msg">{errors.name.message}</p>}
          </div>
          <div>
            <label className="label">Contact Person</label>
            <input {...register('contact_name')} className="input" placeholder="John Doe" />
            {errors.contact_name && <p className="error-msg">{errors.contact_name.message}</p>}
          </div>
          <div>
            <label className="label">Phone Number</label>
            <input {...register('phone')} className="input" placeholder="+92 300 1234567" />
            {errors.phone && <p className="error-msg">{errors.phone.message}</p>}
          </div>
          <div>
            <label className="label">Email Address</label>
            <input {...register('email')} className="input" placeholder="vendor@example.com" />
            {errors.email && <p className="error-msg">{errors.email.message}</p>}
          </div>
          <div>
            <label className="label">NTN / Tax ID</label>
            <input {...register('ntn')} className="input" placeholder="1234567-8" />
            {errors.ntn && <p className="error-msg">{errors.ntn.message}</p>}
          </div>
          <div className="col-span-2">
            <label className="label">Address</label>
            <textarea {...register('address')} className="input h-20 py-2 resize-none" placeholder="123 Street, Karachi" />
            {errors.address && <p className="error-msg">{errors.address.message}</p>}
          </div>
          <div>
            <label className="label">Payment Terms (Days)</label>
            <input {...register('payment_terms_days')} type="number" className="input" placeholder="0" />
            <p className="mt-1 text-[10px] text-slate-500">Number of days allowed for payment.</p>
            {errors.payment_terms_days && <p className="error-msg">{errors.payment_terms_days.message}</p>}
          </div>
        </div>

        <div className="flex justify-end gap-3 pt-6 border-t border-slate-700/60">
          <button type="button" onClick={onClose} className="btn btn-ghost">Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={mutation.isPending}>
            {mutation.isPending ? 'Saving...' : vendor ? 'Update Vendor' : 'Add Vendor'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
