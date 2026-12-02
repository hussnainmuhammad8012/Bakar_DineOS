'use client';

import { useState, useEffect } from 'react';
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { X, Save, Trash2, ChefHat, Image as ImageIcon } from 'lucide-react';
import { clsx } from 'clsx';
import Link from 'next/link';

interface MenuItem {
  id: string;
  name: string;
  description: string | null;
  base_price: number;
  category_id: string;
  tax_rate: number;
  image_url: string | null;
  is_active: boolean;
  sort_order?: number;
}

interface MenuItemEditorProps {
  item: MenuItem | null;
  categories: any[];
  onClose: () => void;
}

function isValidImageUrl(value: string | null | undefined): boolean {
  if (!value) return true;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch {
    return false;
  }
}

export default function MenuItemEditor({ item, categories, onClose }: MenuItemEditorProps) {
  const qc = useQueryClient();
  const [formData, setFormData] = useState<Partial<MenuItem>>({});

  const { data: recipesData, isLoading: recipesLoading } = useQuery({
    queryKey: ['recipe-status', item?.id],
    queryFn: () => apiClient.get(`/recipes?menu_item_id=${item?.id}`),
    enabled: !!item?.id,
  });
  const recipe = (recipesData as any)?.data?.[0];
  const hasRecipe = !!recipe;

  useEffect(() => {
    if (item) {
      // Only copy the fields we actually edit — ignore raw DB columns like
      // status, base_price_pkr, tenant_id, etc.
      setFormData({
        id:          item.id,
        name:        item.name,
        description: item.description ?? '',
        base_price:  Number(item.base_price ?? 0),
        category_id: item.category_id,
        tax_rate:    Number((item as any).tax_rate ?? 0),
        image_url:   item.image_url ?? null,
        is_active:   item.is_active ?? true,
        sort_order:  (item as any).sort_order ?? 0,
      });
    } else {
      setFormData({
        name:        '',
        description: '',
        base_price:  0,
        category_id: categories[0]?.id ?? '',
        tax_rate:    0,
        is_active:   true,
        sort_order:  0,
      });
    }
  }, [item, categories]);

  const saveMutation = useMutation({
    mutationFn: (data: Partial<MenuItem>) => {
      // Whitelist only the fields the API schema accepts.
      // Never forward raw DB columns (status, base_price_pkr, tenant_id,
      // tax_rate:null, etc.) — Zod will reject them and return INTERNAL_ERROR.
      const payload: Record<string, unknown> = {
        name:        data.name,
        category_id: data.category_id,
        base_price:  Number(data.base_price ?? 0),
        tax_rate:    Number(data.tax_rate ?? 0),
        is_active:   data.is_active ?? true,
        sort_order:  data.sort_order ?? 0,
        description: data.description || null,
        image_url:   data.image_url   || null,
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
        <div className="flex h-32 w-full items-center justify-center overflow-hidden rounded-brand border border-slate-700 bg-slate-800/30">
          {formData.image_url ? (
            <img src={formData.image_url} alt={formData.name || 'Menu item preview'} className="h-full w-full object-cover" />
          ) : (
            <div className="text-center text-slate-500">
              <ImageIcon className="mx-auto h-6 w-6" />
              <p className="mt-1 text-xs">Add an image URL below to preview</p>
            </div>
          )}
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-400">Image URL</label>
          <input
            type="url"
            className="input w-full"
            placeholder="https://cdn.example.com/menu-item.jpg"
            value={formData.image_url ?? ''}
            onChange={(e) => setFormData({ ...formData, image_url: e.target.value || null })}
          />
        </div>

        {!isValidImageUrl(formData.image_url) && (
          <p role="alert" className="text-xs text-red-400">Enter a valid HTTP or HTTPS image URL.</p>
        )}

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
              min="0"
              step="0.01"
              className="input w-full"
              value={formData.base_price ?? 0}
              onChange={e => setFormData({ ...formData, base_price: Number(e.target.value) })}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-400">Tax Rate (%)</label>
            <input
              type="number"
              min="0"
              max="50"
              step="0.1"
              className="input w-full"
              value={formData.tax_rate ?? 0}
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

        {item && (
          <div className="rounded-brand border border-slate-700/40 bg-slate-800/40 p-3 space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ChefHat className="h-4 w-4 text-slate-400" />
                <span className="text-sm font-medium text-slate-200">Recipe Association</span>
              </div>
              {recipesLoading ? (
                <span className="text-xs text-slate-500">Checking...</span>
              ) : hasRecipe ? (
                <span className="inline-flex items-center gap-1 rounded bg-emerald-500/10 px-1.5 py-0.5 text-xs font-medium text-emerald-400">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  Recipe Configured
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded bg-rose-500/10 px-1.5 py-0.5 text-xs font-medium text-rose-400">
                  <span className="h-1.5 w-1.5 rounded-full bg-rose-400" />
                  No Recipe Linked
                </span>
              )}
            </div>
            {!recipesLoading && (
              <div className="pt-1">
                {hasRecipe ? (
                  <Link
                    href={`/recipes?recipe_id=${recipe.id}`}
                    className="text-xs font-semibold text-brand-400 hover:text-brand-300 hover:underline"
                  >
                    Manage Recipe: {recipe.name} →
                  </Link>
                ) : (
                  <Link
                    href={`/recipes?action=new&menu_item_id=${item.id}`}
                    className="text-xs font-semibold text-brand-400 hover:text-brand-300 hover:underline"
                  >
                    + Create & Link Recipe Now
                  </Link>
                )}
              </div>
            )}
          </div>
        )}

        <div className="flex items-center justify-between rounded-brand border border-slate-700/40 bg-slate-800/40 p-3">
          <div>
            <p className="text-sm font-medium text-slate-200">Active</p>
            <p className="text-xs text-slate-500">Visible in menu</p>
          </div>
          <button
            type="button"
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

        {saveMutation.isError && (
          <p role="alert" className="rounded border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-400">
            Failed to save: {(saveMutation.error as Error).message}
          </p>
        )}
        {deleteMutation.isError && (
          <p role="alert" className="rounded border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-400">
            Failed to delete: {(deleteMutation.error as Error).message}
          </p>
        )}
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
            disabled={deleteMutation.isPending}
            title="Delete Item"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        )}
        <button
          onClick={() => saveMutation.mutate(formData)}
          disabled={saveMutation.isPending || !formData.name?.trim() || !formData.category_id || categories.length === 0 || Number(formData.base_price ?? 0) < 0 || Number(formData.tax_rate ?? 0) < 0 || Number(formData.tax_rate ?? 0) > 50 || !isValidImageUrl(formData.image_url)}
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
