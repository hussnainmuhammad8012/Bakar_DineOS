'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { Plus, Pencil, Trash2, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CreateBrandSchema } from '@pos/validators/api/brands';
import type { z } from 'zod';

type BrandFormData = z.infer<typeof CreateBrandSchema>;

export default function BrandsTab() {
  const qc = useQueryClient();
  const [isAdding, setIsAdding] = useState(false);
  const [editingBrand, setEditingBrand] = useState<any>(null);

  const { data: brands, isLoading } = useQuery({
    queryKey: ['brands'],
    queryFn: () => apiClient.get<{ data: any[] }>('/brands'),
  });

  const createBrand = useMutation({
    mutationFn: (data: BrandFormData) => apiClient.post('/brands', data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['brands'] });
      setIsAdding(false);
      reset();
    },
  });

  const updateBrand = useMutation({
    mutationFn: (data: BrandFormData) => apiClient.patch(`/brands/${editingBrand.id}`, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['brands'] });
      setEditingBrand(null);
      reset();
    },
  });

  const deleteBrand = useMutation({
    mutationFn: (id: string) => apiClient.delete(`/brands/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['brands'] });
    },
  });

  const { register, handleSubmit, reset, setValue, formState: { errors } } = useForm<BrandFormData>({
    resolver: zodResolver(CreateBrandSchema) as any,
    defaultValues: {
      is_active: true,
    }
  });

  const onSubmit = (data: BrandFormData) => {
    if (editingBrand) {
      updateBrand.mutate(data);
    } else {
      createBrand.mutate(data);
    }
  };

  const handleEdit = (brand: any) => {
    setEditingBrand(brand);
    setValue('name', brand.name);
    setValue('slug', brand.slug);
    setValue('logo_url', brand.logo_url || '');
  };

  if (isLoading) return <Loader2 className="h-6 w-6 animate-spin text-slate-500" />;

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <p className="text-sm text-slate-400">Manage your business brands.</p>
        <button 
          onClick={() => {
            setEditingBrand(null);
            reset();
            setIsAdding(true);
          }}
          className="btn btn-primary btn-sm flex items-center gap-2"
        >
          <Plus className="h-4 w-4" /> Add Brand
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {brands?.data.map((brand) => (
          <div 
            key={brand.id}
            className="rounded-brand border border-slate-700/60 bg-slate-800/40 p-4 space-y-3"
          >
            <div className="flex justify-between items-start">
              <div className="h-12 w-12 rounded bg-slate-700 flex items-center justify-center overflow-hidden">
                {brand.logo_url ? (
                  <img src={brand.logo_url} alt={brand.name} className="h-full w-full object-cover" />
                ) : (
                  <span className="text-xl font-bold text-slate-500">{brand.name[0]}</span>
                )}
              </div>
              <div className="flex gap-1">
                <button 
                  onClick={() => handleEdit(brand)}
                  className="btn btn-ghost btn-icon btn-sm text-slate-400 hover:text-white"
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button 
                  onClick={() => {
                    if (confirm(`Are you sure you want to delete ${brand.name}?`)) {
                      deleteBrand.mutate(brand.id);
                    }
                  }}
                  className="btn btn-ghost btn-icon btn-sm text-slate-400 hover:text-red-400"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div>
              <h3 className="font-semibold text-slate-100">{brand.name}</h3>
              <p className="text-xs text-slate-500">/{brand.slug}</p>
            </div>
          </div>
        ))}
      </div>

      {brands?.data.length === 0 && (
        <div className="text-center py-12 rounded-brand border border-dashed border-slate-700">
          <p className="text-sm text-slate-500">No brands found. Create your first brand to get started.</p>
        </div>
      )}

      <Modal
        isOpen={isAdding || !!editingBrand}
        onClose={() => {
          setIsAdding(false);
          setEditingBrand(null);
          reset();
        }}
        title={editingBrand ? 'Edit Brand' : 'Create New Brand'}
      >
        <form onSubmit={handleSubmit(onSubmit as any)} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">Brand Name</label>
            <input 
              {...register('name')} 
              className="input w-full" 
              placeholder="e.g., Burger King" 
            />
            {errors.name && <p className="mt-1 text-xs text-red-400">{errors.name.message}</p>}
          </div>
          
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">Slug</label>
            <input 
              {...register('slug')} 
              className="input w-full" 
              placeholder="e.g., burger-king" 
            />
            {errors.slug && <p className="mt-1 text-xs text-red-400">{errors.slug.message}</p>}
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">Logo URL (Optional)</label>
            <input 
              {...register('logo_url')} 
              className="input w-full" 
              placeholder="https://example.com/logo.png" 
            />
            {errors.logo_url && <p className="mt-1 text-xs text-red-400">{errors.logo_url.message}</p>}
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-700/60">
            <button 
              type="button" 
              onClick={() => {
                setIsAdding(false);
                reset();
              }}
              className="btn btn-ghost"
            >
              Cancel
            </button>
            <button 
              type="submit" 
              className="btn btn-primary"
              disabled={createBrand.isPending}
            >
              {createBrand.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Create Brand'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
