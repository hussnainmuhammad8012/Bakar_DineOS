'use client';

import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { Plus, Search, ChefHat, Trash2, Pencil, Beaker } from 'lucide-react';

interface Recipe {
  id: string;
  name: string;
  menu_item_id: string | null;
  menu_item_name: string | null;
  yield_qty: string;
  yield_unit: string;
  ingredient_count: number;
  is_active: boolean;
  created_at: string;
}

export default function RecipesPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [form, setForm] = useState<{ name: string; yield_qty: number; yield_unit: string; menu_item_id: string; ingredients: { inventory_item_id: string; qty: number; unit: string; waste_factor_pct: number; sort_order: number }[] }>({ name: '', yield_qty: 1, yield_unit: 'pcs', menu_item_id: '', ingredients: [{ inventory_item_id: '', qty: 0, unit: '', waste_factor_pct: 0, sort_order: 0 }] });

  const { data, isLoading } = useQuery({
    queryKey: ['recipes'],
    queryFn: () => apiClient.get<{ data: Recipe[] }>('/recipes'),
  });

  const { data: invData } = useQuery({
    queryKey: ['inventory', 'items'],
    queryFn: () => apiClient.get<{ data: any[] }>('/inventory/items'),
  });

  const create = useMutation({
    mutationFn: (body: any) => apiClient.post('/recipes', body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['recipes'] }); setIsAdding(false); resetForm(); },
  });

  const remove = useMutation({
    mutationFn: (id: string) => apiClient.delete(`/recipes/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['recipes'] }),
  });

  const toggleActive = useMutation({
    mutationFn: ({ id, is_active }: { id: string; is_active: boolean }) => apiClient.patch(`/recipes/${id}`, { is_active }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['recipes'] }),
  });

  const recipes = data?.data ?? [];
  const inventoryItems = invData?.data ?? [];

  const filtered = useMemo(() => {
    return recipes.filter(r => r.name.toLowerCase().includes(search.toLowerCase()));
  }, [recipes, search]);

  function resetForm() {
    setForm({ name: '', yield_qty: 1, yield_unit: 'pcs', menu_item_id: '', ingredients: [{ inventory_item_id: '', qty: 0, unit: '', waste_factor_pct: 0, sort_order: 0 }] });
  }

  function addIngredientField() {
    setForm(f => ({ ...f, ingredients: [...f.ingredients, { inventory_item_id: '', qty: 0, unit: '', waste_factor_pct: 0, sort_order: f.ingredients.length }] }));
  }

  function updateIngredient(index: number, key: string, value: any) {
    const next = [...form.ingredients];
    const updated = { ...next[index], [key]: value } as typeof next[number];
    next[index] = updated;
    setForm(f => ({ ...f, ingredients: next }));
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Recipes</h1>
          <p className="text-sm text-slate-500">Define menu item recipes and ingredient BOMs.</p>
        </div>
        <button onClick={() => setIsAdding(true)} className="btn btn-primary"><Plus className="h-4 w-4" /> New Recipe</button>
      </div>

      <div className="card p-5 border-slate-700/40 bg-slate-900/40 backdrop-blur-md">
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-500/10 text-amber-400">
            <ChefHat className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-widest text-slate-500">Total Recipes</p>
            <p className="text-2xl font-bold text-white">{recipes.length}</p>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input className="input w-full pl-9" placeholder="Search recipes..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>
      </div>

      {isAdding && (
        <div className="card card-body space-y-4 border-slate-700/40 bg-slate-900/40">
          <h3 className="font-semibold text-white">New Recipe</h3>
          <div className="grid gap-4 sm:grid-cols-3">
            <input className="input" placeholder="Recipe Name" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
            <input className="input" type="number" placeholder="Yield Qty" value={form.yield_qty} onChange={e => setForm({ ...form, yield_qty: Number(e.target.value) })} />
            <input className="input" placeholder="Yield Unit" value={form.yield_unit} onChange={e => setForm({ ...form, yield_unit: e.target.value })} />
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-medium text-slate-300">Ingredients</h4>
              <button onClick={addIngredientField} className="btn btn-ghost btn-sm text-slate-300"><Plus className="h-3.5 w-3.5" /> Add</button>
            </div>
            {form.ingredients.map((ing, idx) => (
              <div key={idx} className="grid gap-3 sm:grid-cols-4">
                <select className="input" value={ing.inventory_item_id} onChange={e => updateIngredient(idx, 'inventory_item_id', e.target.value)}>
                  <option value="">Select Item</option>
                  {inventoryItems.map(i => <option key={i.id} value={i.id}>{i.display_name}</option>)}
                </select>
                <input className="input" type="number" placeholder="Qty" value={ing.qty || ''} onChange={e => updateIngredient(idx, 'qty', Number(e.target.value))} />
                <input className="input" placeholder="Unit" value={ing.unit} onChange={e => updateIngredient(idx, 'unit', e.target.value)} />
                <input className="input" type="number" placeholder="Waste %" value={ing.waste_factor_pct || ''} onChange={e => updateIngredient(idx, 'waste_factor_pct', Number(e.target.value))} />
              </div>
            ))}
          </div>

          <div className="flex gap-2">
            <button onClick={() => create.mutate({ name: form.name, yield_qty: form.yield_qty, yield_unit: form.yield_unit, menu_item_id: form.menu_item_id || undefined, ingredients: form.ingredients.filter(i => i.inventory_item_id && i.qty > 0) })} className="btn btn-primary">Save</button>
            <button onClick={() => { setIsAdding(false); resetForm(); }} className="btn btn-ghost text-slate-400">Cancel</button>
          </div>
        </div>
      )}

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>Recipe</th>
                <th>Linked Item</th>
                <th>Yield</th>
                <th>Ingredients</th>
                <th>Status</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr><td colSpan={6} className="py-12 text-center text-slate-500">Loading...</td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={6} className="py-12 text-center text-slate-500">No recipes found.</td></tr>
              ) : (
                filtered.map(r => (
                  <tr key={r.id}>
                    <td className="font-medium text-white">{r.name}</td>
                    <td className="text-xs text-slate-400">{r.menu_item_name ?? '—'}</td>
                    <td className="text-xs text-slate-400">{r.yield_qty} {r.yield_unit}</td>
                    <td>
                      <span className="badge badge-blue text-[10px] flex items-center gap-1"><Beaker className="h-3 w-3" /> {r.ingredient_count}</span>
                    </td>
                    <td>
                      <button onClick={() => toggleActive.mutate({ id: r.id, is_active: !r.is_active })} className={r.is_active ? 'badge badge-green text-[10px]' : 'badge badge-slate text-[10px]'}>
                        {r.is_active ? 'Active' : 'Inactive'}
                      </button>
                    </td>
                    <td className="text-right">
                      <button onClick={() => remove.mutate(r.id)} className="btn btn-ghost btn-icon btn-sm"><Trash2 className="h-3.5 w-3.5 text-red-400" /></button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
