'use client';

import { useState, useEffect } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { X, Save, Trash2, Camera } from 'lucide-react';
import { clsx } from 'clsx';

interface MenuItem {
  id: string;
  name: string;
  description: string | null;
  base_price: number;
  category_id: string;
  tax_rate: number;
  image_url: string | null;
  is_active: boolean;
}

interface MenuItemEditorProps {
  item: MenuItem | null;
  categories: any[];
  onClose: () => void;
}

export default function MenuItemEditor({ item, categories, onClose }: MenuItemEditorProps) {
  const qc = useQueryClient();
  const [formData, setFormData] = useState<Partial<MenuItem>>({});

  useEffect(() => {
    if (item) {
      setFormData(item);
    } else {
      setFormData({
        name: '',
        description: '',
        base_price: 0,
        category_id: categories[0]?.id ?? '',
        tax_rate: 0,
        is_active: true,
      });
    }
  }, [item, categories]);

  const saveMutation = useMutation({
    mutationFn: (data: Partial<MenuItem>) => {
      // Clean up data for API
      const payload = {
        ...data,
        base_price: Number(data.base_price),
        tax_rate: Number(data.tax_rate),
      };
      
      if (item) {
        return apiClient.patch(`/menu/items/${item.id}`, payload);
      } else {
        return apiClient.post('/menu/items', payload);
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['menu-items'] });
      onClose();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => apiClient.delete(`/menu/items/${item?.id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['menu-items'] });
      onClose();
    },
  });

  if (!item && formData.name === undefined) return null;

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-slate-700/60 pb-4">
        <h3 className="text-lg font-semibold text-slate-100">
          {item ? 'Edit Item' : 'New Item'}
        </h3>
        <button onClick={onClose} className="text-slate-500 hover:text-slate-300">
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto py-4 pr-1 scrollbar-thin">
        {/* Image Placeholder */}
        <div className="group relative flex h-32 w-full cursor-pointer items-center justify-center rounded-brand border-2 border-dashed border-slate-700 bg-slate-800/20 hover:border-brand-500/50">
          {formData.image_url ? (
            <img src={formData.image_url} alt="Item" className="h-full w-full rounded-brand object-cover" />
          ) : (
            <div className="text-center">
              <Camera className="mx-auto h-6 w-6 text-slate-500" />
              <p className="mt-1 text-xs text-slate-500">Upload Image</p>
            </div>
          )}
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-400">Name</label>
          <input
            type="text"
            className="input w-full"
            placeholder="e.g. Zinger Burger"
            value={formData.name || ''}
            onChange={e => setFormData({ ...formData, name: e.target.value })}
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-400">Category</label>
          <select
            className="input w-full appearance-none"
            value={formData.category_id || ''}
            onChange={e => setFormData({ ...formData, category_id: e.target.value })}
          >
            {categories.map(c => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-400">Base Price (PKR)</label>
            <input
              type="number"
              className="input w-full"
              value={formData.base_price || 0}
              onChange={e => setFormData({ ...formData, base_price: Number(e.target.value) })}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-400">Tax Rate (%)</label>
            <input
              type="number"
              className="input w-full"
              value={formData.tax_rate || 0}
              onChange={e => setFormData({ ...formData, tax_rate: Number(e.target.value) })}
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-400">Description</label>
          <textarea
            className="input h-24 w-full py-2 resize-none"
            placeholder="Item details, ingredients, etc."
            value={formData.description || ''}
            onChange={e => setFormData({ ...formData, description: e.target.value })}
          />
        </div>

        <div className="flex items-center justify-between rounded-brand border border-slate-700/40 bg-slate-800/40 p-3">
          <div>
            <p className="text-sm font-medium text-slate-200">Active</p>
            <p className="text-xs text-slate-500">Visible in menu</p>
          </div>
          <button
            onClick={() => setFormData({ ...formData, is_active: !formData.is_active })}
            className={clsx(
              'relative h-6 w-11 rounded-full transition-colors',
              formData.is_active ? 'bg-brand-500' : 'bg-slate-700'
            )}
          >
            <span className={clsx(
              'absolute left-1 top-1 h-4 w-4 rounded-full bg-white transition-transform',
              formData.is_active ? 'translate-x-5' : 'translate-x-0'
            )} />
          </button>
        </div>
      </div>

      <div className="flex items-center gap-3 border-t border-slate-700/60 pt-4">
        {item && (
          <button
            onClick={() => {
              if (confirm('Are you sure you want to delete this item?')) {
                deleteMutation.mutate();
              }
            }}
            className="btn btn-ghost border-red-500/50 text-red-400 hover:bg-red-500/10"
            title="Delete Item"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        )}
        <button
          onClick={() => saveMutation.mutate(formData)}
          disabled={saveMutation.isPending || !formData.name}
          className="btn btn-primary flex-1 gap-2"
        >
          {saveMutation.isPending ? (
            <span className="flex items-center gap-2">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/20 border-t-white" />
              Saving...
            </span>
          ) : (
            <>
              <Save className="h-4 w-4" />
              {item ? 'Update Item' : 'Create Item'}
            </>
          )}
        </button>
      </div>
    </div>
  );
}
