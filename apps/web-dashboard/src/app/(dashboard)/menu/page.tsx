'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { Plus, Pencil, UtensilsCrossed } from 'lucide-react';
import { clsx } from 'clsx';

import MenuItemEditor from '@/components/menu/MenuItemEditor';
import { Modal } from '@/components/ui/Modal';

function MenuItemRow({
  item,
  onEdit,
  isSelected,
}: {
  item: any;
  onEdit: (item: any) => void;
  isSelected: boolean;
}) {
  return (
    <div
      className={clsx(
        'flex items-center gap-3 rounded-brand border p-3 transition-colors',
        isSelected
          ? 'border-brand-500/50 bg-brand-500/5'
          : 'border-slate-700/40 bg-slate-800/40',
      )}
    >
      <div
        className="flex min-w-0 flex-1 cursor-pointer items-center gap-3"
        onClick={() => onEdit(item)}
      >
        {item.image_url ? (
          <img src={item.image_url} alt={item.name} className="h-10 w-10 rounded object-cover" />
        ) : (
          <div className="flex h-10 w-10 items-center justify-center rounded bg-slate-700/50">
            <UtensilsCrossed className="h-5 w-5 text-slate-500" />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-slate-200">{item.name}</p>
          <p className="text-xs text-slate-400">
            PKR {Number(item.base_price ?? 0).toLocaleString('en-PK')}
          </p>
        </div>
        {!item.is_active && <span className="badge badge-red">Inactive</span>}
      </div>
      <button
        onClick={() => onEdit(item)}
        className="btn btn-ghost btn-icon btn-sm"
        title={`Edit ${item.name}`}
      >
        <Pencil className="h-3 w-3" />
      </button>
    </div>
  );
}

export default function MenuPage() {
  const qc = useQueryClient();
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [editingItem, setEditingItem] = useState<any | null>(null);
  const [isAddingCategory, setIsAddingCategory] = useState(false);

  const createCategory = useMutation({
    mutationFn: (name: string) => apiClient.post('/menu/categories', { name, sort_order: 0 }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['menu-categories'] });
      setIsAddingCategory(false);
    },
  });

  const {
    data: categoriesData,
    isLoading: categoriesLoading,
    isError: categoriesError,
    error: categoriesErrorValue,
  } = useQuery({
    queryKey: ['menu-categories'],
    queryFn: () => apiClient.get<{ data: any[] }>('/menu/categories'),
  });

  const {
    data: itemsData,
    isLoading: itemsLoading,
    isError: itemsError,
    error: itemsErrorValue,
  } = useQuery({
    queryKey: ['menu-items'],
    queryFn: () => apiClient.get<{ data: any[] }>('/menu/items'),
  });

  const categories = categoriesData?.data ?? [];
  const items = itemsData?.data ?? [];
  const filteredItems = selectedCategory
    ? items.filter(i => i.category_id === selectedCategory)
    : items;

  return (
    <div className="flex h-full gap-6">
      {/* Left: Categories */}
      <div className="w-52 shrink-0 space-y-1">
        <div className="mb-2 flex items-center justify-between px-2">
          <p className="text-xs font-semibold uppercase tracking-widest text-slate-500">Categories</p>
          <button 
            onClick={() => setIsAddingCategory(true)}
            className="btn btn-ghost btn-icon btn-sm"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>
        <button
          onClick={() => setSelectedCategory(null)}
          className={clsx('nav-item w-full text-left', !selectedCategory && 'nav-item-active')}
        >
          All Items
        </button>
        {categoriesLoading && <p className="px-2 py-3 text-xs text-slate-500">Loading categories…</p>}
        {categoriesError && <p role="alert" className="px-2 py-3 text-xs text-red-400">{(categoriesErrorValue as Error).message}</p>}
        {categories.map(cat => (
          <button
            key={cat.id}
            onClick={() => setSelectedCategory(cat.id)}
            className={clsx('nav-item w-full text-left', selectedCategory === cat.id && 'nav-item-active')}
          >
            {cat.name}
          </button>
        ))}
      </div>

      {/* Center: Items list */}
      <div className="flex-1 overflow-y-auto pr-2 scrollbar-thin">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-100">
            {selectedCategory ? categories.find(c => c.id === selectedCategory)?.name : 'All Items'}
            <span className="ml-2 text-sm font-normal text-slate-400">({filteredItems.length})</span>
          </h2>
          <button 
            className="btn btn-primary"
            disabled={categories.length === 0}
            title={categories.length === 0 ? 'Create a category first' : 'Add a menu item'}
            onClick={() => setEditingItem({})}
          >
            <Plus className="h-4 w-4" /> Add Item
          </button>
        </div>

        <div className="space-y-2">
          {itemsLoading ? (
            <div className="rounded-brand border border-slate-700/60 p-10 text-center text-sm text-slate-500">Loading menu items…</div>
          ) : itemsError ? (
            <div role="alert" className="rounded-brand border border-red-500/30 bg-red-500/5 p-10 text-center text-sm text-red-400">
              Could not load menu items: {(itemsErrorValue as Error).message}
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="rounded-brand border border-dashed border-slate-700 p-10 text-center">
              <UtensilsCrossed className="mx-auto h-7 w-7 text-slate-600" />
              <p className="mt-3 text-sm text-slate-400">No menu items in this category.</p>
            </div>
          ) : (
            filteredItems.map(item => (
              <MenuItemRow
                key={item.id}
                item={item}
                isSelected={editingItem?.id === item.id}
                onEdit={setEditingItem}
              />
            ))
          )}
        </div>
      </div>

      {/* Right: Item editor */}
      <div className="w-96 shrink-0 rounded-brand border border-slate-700/60 bg-slate-800/40 p-5 shadow-2xl">
        {editingItem ? (
          <MenuItemEditor 
            item={editingItem.id ? editingItem : null} 
            categories={categories}
            onClose={() => setEditingItem(null)}
          />
        ) : (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <div className="rounded-full bg-slate-700/30 p-4">
              <UtensilsCrossed className="h-8 w-8 text-slate-500" />
            </div>
            <p className="mt-4 text-sm font-medium text-slate-300">No Item Selected</p>
            <p className="mt-1 text-xs text-slate-500">
              Select an item to edit its details, pricing, and availability.
            </p>
          </div>
        )}
      </div>

      {/* Category Modal */}
      {isAddingCategory && (
        <Modal 
          isOpen 
          onClose={() => setIsAddingCategory(false)} 
          title="New Category"
        >
          <form onSubmit={(e) => {
            e.preventDefault();
            const formData = new FormData(e.currentTarget);
            const name = String(formData.get('categoryName') ?? '').trim();
            if (name) createCategory.mutate(name);
          }} className="space-y-4">
            <div>
              <label className="label text-slate-300">Category Name</label>
              <input name="categoryName" required maxLength={255} className="input w-full" autoFocus placeholder="e.g., Burgers" />
            </div>
            {createCategory.isError && (
              <p role="alert" className="text-xs text-red-400">{(createCategory.error as Error).message}</p>
            )}
            <div className="flex justify-end gap-3 pt-4 border-t border-slate-700/60">
              <button type="button" onClick={() => setIsAddingCategory(false)} className="btn btn-ghost">Cancel</button>
              <button type="submit" className="btn btn-primary" disabled={createCategory.isPending}>
                {createCategory.isPending ? 'Creating...' : 'Create Category'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
