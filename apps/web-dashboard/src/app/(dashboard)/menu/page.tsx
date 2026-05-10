'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { Plus, GripVertical, Pencil, UtensilsCrossed } from 'lucide-react';
import { clsx } from 'clsx';
import { DndContext, closestCenter } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

import MenuItemEditor from '@/components/menu/MenuItemEditor';
import { Modal } from '@/components/ui/Modal';

function SortableItem({ item, onEdit, isSelected }: { item: any; onEdit: (item: any) => void; isSelected: boolean }) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id: item.id });
  const style = { transform: CSS.Transform.toString(transform), transition };
  return (
    <div 
      ref={setNodeRef} 
      style={style} 
      className={clsx(
        'flex items-center gap-3 rounded-brand border p-3 transition-colors',
        isSelected ? 'border-brand-500/50 bg-brand-500/5' : 'border-slate-700/40 bg-slate-800/40'
      )}
    >
      <button {...attributes} {...listeners} className="cursor-grab text-slate-500 hover:text-slate-300">
        <GripVertical className="h-4 w-4" />
      </button>
      <div 
        className="flex flex-1 items-center gap-3 cursor-pointer"
        onClick={() => onEdit(item)}
      >
        {item.image_url ? (
          <img src={item.image_url} alt={item.name} className="h-10 w-10 rounded object-cover" />
        ) : (
          <div className="h-10 w-10 rounded bg-slate-700/50 flex items-center justify-center">
            <UtensilsCrossed className="h-5 w-5 text-slate-500" />
          </div>
        )}
        <div className="flex-1">
          <p className="text-sm font-medium text-slate-200">{item.name}</p>
          <p className="text-xs text-slate-400">PKR {item.base_price?.toLocaleString()}</p>
        </div>
        {!item.is_active && <span className="badge badge-red">Inactive</span>}
      </div>
      <button onClick={() => onEdit(item)} className="btn btn-ghost btn-icon btn-sm">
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

  const { data: categoriesData } = useQuery({
    queryKey: ['menu-categories'],
    queryFn: () => apiClient.get<{ data: any[] }>('/menu/categories'),
  });

  const { data: itemsData } = useQuery({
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
            onClick={() => setEditingItem({})}
          >
            <Plus className="h-4 w-4" /> Add Item
          </button>
        </div>

        <DndContext 
          collisionDetection={closestCenter}
          onDragEnd={(event) => {
            const { active, over } = event;
            if (over && active.id !== over.id) {
              const oldIndex = filteredItems.findIndex(i => i.id === active.id);
              const newIndex = filteredItems.findIndex(i => i.id === over.id);
              // Optimistic UI or API call would go here
              console.log('New order:', oldIndex, '->', newIndex);
            }
          }}
        >
          <SortableContext items={filteredItems.map(i => i.id)} strategy={verticalListSortingStrategy}>
            <div className="space-y-2">
              {filteredItems.map(item => (
                <SortableItem 
                  key={item.id} 
                  item={item} 
                  isSelected={editingItem?.id === item.id}
                  onEdit={setEditingItem} 
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>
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
            const name = (e.target as any).categoryName.value;
            if (name) createCategory.mutate(name);
          }} className="space-y-4">
            <div>
              <label className="label text-slate-300">Category Name</label>
              <input name="categoryName" className="input w-full" autoFocus placeholder="e.g., Burgers" />
            </div>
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
