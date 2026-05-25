'use client';

import { useState, useMemo, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { Plus, Search, ChefHat, Trash2, Pencil, Beaker, X, Save, AlertCircle } from 'lucide-react';
import { useSearchParams, useRouter } from 'next/navigation';

interface Recipe {
  id: string;
  name: string;
  menu_item_id: string | null;
  menu_item_name: string | null;
  variant_id: string | null;
  variant_name?: string | null;
  yield_qty: string;
  yield_unit: string;
  ingredient_count: number;
  is_active: boolean;
  created_at: string;
}

export default function RecipesPage() {
  const qc = useQueryClient();
  const searchParams = useSearchParams();
  const router = useRouter();

  const queryRecipeId = searchParams.get('recipe_id');
  const queryMenuItemId = searchParams.get('menu_item_id');
  const queryAction = searchParams.get('action');

  const [search, setSearch] = useState('');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingRecipeId, setEditingRecipeId] = useState<string | null>(null);

  const [form, setForm] = useState<{
    name: string;
    menu_item_id: string;
    variant_id: string;
    yield_qty: number;
    yield_unit: string;
    ingredients: {
      inventory_item_id: string;
      qty: number;
      unit: string;
      waste_factor_pct: number;
      sort_order: number;
    }[];
  }>({
    name: '',
    menu_item_id: '',
    variant_id: '',
    yield_qty: 1,
    yield_unit: 'pcs',
    ingredients: [{ inventory_item_id: '', qty: 0, unit: 'g', waste_factor_pct: 0, sort_order: 0 }]
  });

  // Queries
  const { data, isLoading } = useQuery({
    queryKey: ['recipes'],
    queryFn: () => apiClient.get<{ data: Recipe[] }>('/recipes'),
  });

  const { data: invData } = useQuery({
    queryKey: ['inventory', 'items'],
    queryFn: () => apiClient.get<{ data: any[] }>('/inventory/items'),
  });

  const { data: menuItemsData } = useQuery({
    queryKey: ['menu-items'],
    queryFn: () => apiClient.get<{ data: any[] }>('/menu/items'),
  });

  // Fetch variants dynamically when a menu item is selected
  const { data: variantsData, isLoading: isLoadingVariants } = useQuery({
    queryKey: ['menu-item-variants', form.menu_item_id],
    queryFn: () => form.menu_item_id ? apiClient.get<{ data: any[] }>(`/menu/items/${form.menu_item_id}/variants`) : null,
    enabled: !!form.menu_item_id,
  });

  // Fetch recipe single details when editing
  const { data: editingRecipeData, isLoading: isLoadingRecipeDetails } = useQuery({
    queryKey: ['recipe-details', editingRecipeId],
    queryFn: () => editingRecipeId ? apiClient.get<{ data: any }>(`/recipes/${editingRecipeId}`) : null,
    enabled: !!editingRecipeId,
  });

  const recipes = data?.data ?? [];
  const inventoryItems = invData?.data ?? [];
  const menuItems = menuItemsData?.data ?? [];
  const variants = variantsData?.data ?? [];

  // Listen to deep linking search parameters
  useEffect(() => {
    if (queryRecipeId) {
      setEditingRecipeId(queryRecipeId);
    } else if (queryAction === 'new') {
      setEditingRecipeId(null);
      setIsFormOpen(true);
      setForm({
        name: '',
        menu_item_id: queryMenuItemId || '',
        variant_id: '',
        yield_qty: 1,
        yield_unit: 'pcs',
        ingredients: [{ inventory_item_id: '', qty: 0, unit: 'g', waste_factor_pct: 0, sort_order: 0 }]
      });
    }
  }, [queryRecipeId, queryAction, queryMenuItemId]);

  // Pre-fill form when editing recipe details load
  useEffect(() => {
    if (editingRecipeData?.data) {
      const r = editingRecipeData.data;
      setForm({
        name: r.name || '',
        menu_item_id: r.menu_item_id || '',
        variant_id: r.variant_id || '',
        yield_qty: Number(r.yield_qty || 1),
        yield_unit: r.yield_unit || 'pcs',
        ingredients: r.ingredients?.map((ing: any, idx: number) => ({
          inventory_item_id: ing.inventory_item_id || '',
          qty: Number(ing.qty || 0),
          unit: ing.unit || 'g',
          waste_factor_pct: Number(ing.waste_factor_pct || 0),
          sort_order: ing.sort_order ?? idx,
        })) || [{ inventory_item_id: '', qty: 0, unit: 'g', waste_factor_pct: 0, sort_order: 0 }]
      });
      setIsFormOpen(true);
    }
  }, [editingRecipeData]);

  // Pre-fill recipe name if linked menu item is selected
  useEffect(() => {
    if (form.menu_item_id && !form.name && menuItems.length > 0) {
      const item = menuItems.find(i => i.id === form.menu_item_id);
      if (item) {
        setForm(f => ({ ...f, name: `${item.name} Recipe` }));
      }
    }
  }, [form.menu_item_id, menuItems]);

  // Mutations
  const saveMutation = useMutation({
    mutationFn: (body: any) => {
      if (editingRecipeId) {
        return apiClient.patch(`/recipes/${editingRecipeId}`, body);
      } else {
        return apiClient.post('/recipes', body);
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['recipes'] });
      handleCloseForm();
    },
  });

  const remove = useMutation({
    mutationFn: (recipeId: string) => apiClient.delete(`/recipes/${recipeId}`),
    onSuccess: (_data, deletedId) => {
      qc.invalidateQueries({ queryKey: ['recipes'] });
      if (editingRecipeId === deletedId) {
        handleCloseForm();
      }
    },
  });

  const toggleActive = useMutation({
    mutationFn: ({ id, is_active }: { id: string; is_active: boolean }) =>
      apiClient.patch(`/recipes/${id}`, { is_active }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['recipes'] }),
  });

  const filtered = useMemo(() => {
    return recipes.filter(r =>
      r.name.toLowerCase().includes(search.toLowerCase()) ||
      (r.menu_item_name && r.menu_item_name.toLowerCase().includes(search.toLowerCase()))
    );
  }, [recipes, search]);

  function resetForm() {
    setForm({
      name: '',
      menu_item_id: '',
      variant_id: '',
      yield_qty: 1,
      yield_unit: 'pcs',
      ingredients: [{ inventory_item_id: '', qty: 0, unit: 'g', waste_factor_pct: 0, sort_order: 0 }]
    });
  }

  function handleCloseForm() {
    setIsFormOpen(false);
    setEditingRecipeId(null);
    resetForm();
    // Clear URL search params beautifully
    router.replace('/recipes');
  }

  function addIngredientField() {
    setForm(f => ({
      ...f,
      ingredients: [
        ...f.ingredients,
        { inventory_item_id: '', qty: 0, unit: 'g', waste_factor_pct: 0, sort_order: f.ingredients.length }
      ]
    }));
  }

  function removeIngredientField(index: number) {
    setForm(f => {
      const next = f.ingredients.filter((_, idx) => idx !== index);
      return {
        ...f,
        ingredients: next.length > 0 ? next : [{ inventory_item_id: '', qty: 0, unit: 'g', waste_factor_pct: 0, sort_order: 0 }]
      };
    });
  }

  function updateIngredient(index: number, key: string, value: any) {
    const next = [...form.ingredients];
    const updated = { ...next[index], [key]: value } as typeof next[number];

    // If changing inventory item, pre-fill unit with base_unit
    if (key === 'inventory_item_id') {
      const item = inventoryItems.find(i => i.id === value);
      if (item) {
        updated.unit = item.base_unit;
      }
    }

    next[index] = updated;
    setForm(f => ({ ...f, ingredients: next }));
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;

    const payload = {
      name: form.name.trim(),
      yield_qty: Number(form.yield_qty || 1),
      yield_unit: form.yield_unit.trim() || 'pcs',
      menu_item_id: form.menu_item_id || null,
      variant_id: form.variant_id || null,
      ingredients: form.ingredients
        .filter(i => i.inventory_item_id && Number(i.qty) > 0)
        .map((i, index) => ({
          inventory_item_id: i.inventory_item_id,
          qty: Number(i.qty),
          unit: i.unit.trim() || 'g',
          waste_factor_pct: Number(i.waste_factor_pct || 0),
          sort_order: index
        }))
    };

    saveMutation.mutate(payload);
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Recipes & BOM</h1>
          <p className="text-sm text-slate-400">Define recipes, kitchen yields, and ingredient bills of materials.</p>
        </div>
        {!isFormOpen && (
          <button
            onClick={() => {
              setIsFormOpen(true);
              setEditingRecipeId(null);
              resetForm();
            }}
            className="btn btn-primary flex items-center gap-2"
          >
            <Plus className="h-4 w-4" /> New Recipe
          </button>
        )}
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="card p-5 border-slate-700/40 bg-slate-900/40 backdrop-blur-md flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-500/10 text-amber-400">
            <ChefHat className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-widest text-slate-500">Active Recipes</p>
            <p className="text-2xl font-bold text-white">{recipes.filter(r => r.is_active).length}</p>
          </div>
        </div>
        <div className="card p-5 border-slate-700/40 bg-slate-900/40 backdrop-blur-md flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-400">
            <Beaker className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-widest text-slate-500">Linked to Menu Items</p>
            <p className="text-2xl font-bold text-white">{recipes.filter(r => r.menu_item_id).length}</p>
          </div>
        </div>
      </div>

      {/* Recipe Builder Form / Drawer Panel */}
      {isFormOpen && (
        <div className="card border-slate-700/50 bg-slate-900/60 p-6 shadow-xl space-y-6 relative overflow-hidden backdrop-blur-md animate-in fade-in slide-in-from-top duration-200">
          <div className="flex items-center justify-between border-b border-slate-800 pb-4">
            <div className="flex items-center gap-2">
              <ChefHat className="h-5 w-5 text-brand-400" />
              <h3 className="text-lg font-bold text-white">
                {editingRecipeId ? `Edit Recipe: ${form.name}` : 'Create New Recipe'}
              </h3>
            </div>
            <button onClick={handleCloseForm} className="text-slate-400 hover:text-white transition-colors">
              <X className="h-5 w-5" />
            </button>
          </div>

          {isLoadingRecipeDetails && editingRecipeId ? (
            <div className="py-12 text-center text-slate-400">Loading recipe details...</div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="grid gap-6 md:grid-cols-2">
                {/* Menu Item Linkage */}
                <div className="space-y-4 rounded-brand border border-slate-800 bg-slate-950/20 p-4">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">Menu Association</h4>
                  
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-400">Parent Menu Item</label>
                    <select
                      className="input w-full bg-slate-900 border-slate-700/60"
                      value={form.menu_item_id}
                      onChange={e => setForm(f => ({ ...f, menu_item_id: e.target.value, variant_id: '' }))}
                    >
                      <option value="">Select Menu Item (None - Standalone Recipe)</option>
                      {menuItems.map(item => (
                        <option key={item.id} value={item.id}>{item.name}</option>
                      ))}
                    </select>
                  </div>

                  {form.menu_item_id && (
                    <div className="animate-in fade-in duration-200">
                      <label className="mb-1.5 block text-xs font-medium text-slate-400">
                        Variant Specific {isLoadingVariants && <span className="text-slate-500">(loading...)</span>}
                      </label>
                      <select
                        className="input w-full bg-slate-900 border-slate-700/60"
                        value={form.variant_id}
                        onChange={e => setForm(f => ({ ...f, variant_id: e.target.value }))}
                        disabled={variants.length === 0}
                      >
                        <option value="">Apply to Base Item (All variants if no override)</option>
                        {variants.map(v => (
                          <option key={v.id} value={v.id}>{v.name} (+PKR {Number(v.price_delta || 0).toFixed(2)})</option>
                        ))}
                      </select>
                      {variants.length === 0 && !isLoadingVariants && (
                        <p className="mt-1 text-[11px] text-slate-500">This menu item has no variants.</p>
                      )}
                    </div>
                  )}
                </div>

                {/* Recipe Yield Info */}
                <div className="space-y-4 rounded-brand border border-slate-800 bg-slate-950/20 p-4">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">Recipe Properties</h4>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-400">Recipe Name</label>
                    <input
                      type="text"
                      className="input w-full bg-slate-900 border-slate-700/60"
                      placeholder="e.g. Spicy Zinger Burger Recipe"
                      value={form.name}
                      onChange={e => setForm({ ...form, name: e.target.value })}
                      required
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-slate-400">Yield Quantity</label>
                      <input
                        type="number"
                        min="0.001"
                        step="0.001"
                        className="input w-full bg-slate-900 border-slate-700/60"
                        value={form.yield_qty}
                        onChange={e => setForm({ ...form, yield_qty: Number(e.target.value) })}
                        required
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-slate-400">Yield Unit</label>
                      <input
                        type="text"
                        className="input w-full bg-slate-900 border-slate-700/60"
                        placeholder="e.g. pcs, g, portions"
                        value={form.yield_unit}
                        onChange={e => setForm({ ...form, yield_unit: e.target.value })}
                        required
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Ingredients Array list */}
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                  <h4 className="text-sm font-bold text-white flex items-center gap-2">
                    <Beaker className="h-4 w-4 text-brand-400" />
                    Ingredients Bill of Materials
                  </h4>
                  <button
                    type="button"
                    onClick={addIngredientField}
                    className="btn btn-ghost btn-sm text-brand-400 hover:text-brand-300 flex items-center gap-1"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Ingredient
                  </button>
                </div>

                <div className="space-y-3">
                  {form.ingredients.map((ing, idx) => (
                    <div
                      key={idx}
                      className="grid gap-3 sm:grid-cols-12 items-end rounded-brand border border-slate-800 bg-slate-900/40 p-3 relative group hover:border-slate-700 transition-colors"
                    >
                      <div className="sm:col-span-4">
                        <label className="mb-1 block text-[10px] uppercase font-bold text-slate-500">Inventory Raw Item</label>
                        <select
                          className="input w-full bg-slate-900 border-slate-700/60 text-xs"
                          value={ing.inventory_item_id}
                          onChange={e => updateIngredient(idx, 'inventory_item_id', e.target.value)}
                          required
                        >
                          <option value="">-- Select raw item --</option>
                          {inventoryItems.map(i => (
                            <option key={i.id} value={i.id}>
                              {i.display_name} ({i.base_unit})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="sm:col-span-2">
                        <label className="mb-1 block text-[10px] uppercase font-bold text-slate-500">Recipe Qty</label>
                        <input
                          type="number"
                          min="0.00001"
                          step="any"
                          placeholder="0.00"
                          className="input w-full bg-slate-900 border-slate-700/60 text-xs"
                          value={ing.qty || ''}
                          onChange={e => updateIngredient(idx, 'qty', Number(e.target.value))}
                          required
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="mb-1 block text-[10px] uppercase font-bold text-slate-500">Cooking Unit</label>
                        <input
                          type="text"
                          placeholder="e.g. g, slice"
                          className="input w-full bg-slate-900 border-slate-700/60 text-xs"
                          value={ing.unit}
                          onChange={e => updateIngredient(idx, 'unit', e.target.value)}
                          required
                        />
                      </div>

                      <div className="sm:col-span-3">
                        <label className="mb-1 block text-[10px] uppercase font-bold text-slate-500">Wastage / Loss (%)</label>
                        <input
                          type="number"
                          min="0"
                          max="95"
                          placeholder="0%"
                          className="input w-full bg-slate-900 border-slate-700/60 text-xs"
                          value={ing.waste_factor_pct || ''}
                          onChange={e => updateIngredient(idx, 'waste_factor_pct', Number(e.target.value))}
                        />
                      </div>

                      <div className="sm:col-span-1 flex justify-center pb-0.5">
                        <button
                          type="button"
                          onClick={() => removeIngredientField(idx)}
                          className="p-2 text-slate-500 hover:text-red-400 hover:bg-red-500/10 rounded-md transition-colors"
                          title="Remove item"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {form.ingredients.filter(i => i.inventory_item_id).length === 0 && (
                  <div className="flex items-center gap-2 rounded-brand border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-400">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    Please select at least one inventory item to perform live stock deduction.
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-between border-t border-slate-800 pt-4">
                {editingRecipeId ? (
                  <button
                    type="button"
                    onClick={() => {
                      if (confirm('Are you sure you want to permanently delete this recipe?')) {
                        remove.mutate(editingRecipeId);
                      }
                    }}
                    className="btn btn-ghost border-red-500/40 text-red-400 hover:bg-red-500/10 flex items-center gap-1.5"
                  >
                    <Trash2 className="h-4 w-4" /> Delete Recipe
                  </button>
                ) : (
                  <div />
                )}

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={handleCloseForm}
                    className="btn btn-ghost text-slate-400"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saveMutation.isPending || !form.name.trim()}
                    className="btn btn-primary flex items-center gap-2"
                  >
                    {saveMutation.isPending ? (
                      <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/20 border-t-white" />
                    ) : (
                      <Save className="h-4 w-4" />
                    )}
                    {editingRecipeId ? 'Update Recipe' : 'Create Recipe'}
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="flex items-center gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            className="input w-full pl-9"
            placeholder="Search recipes by name or linked menu item..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
      </div>

      {/* Recipes Listing Table */}
      <div className="card overflow-hidden border-slate-700/30 bg-slate-900/30 backdrop-blur-md">
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>Recipe</th>
                <th>Linked Menu Item</th>
                <th>Yield Output</th>
                <th>BOM ingredients</th>
                <th>Deduction Status</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-500">
                    <span className="inline-block h-6 w-6 animate-spin rounded-full border-2 border-slate-500 border-t-transparent" />
                    <p className="mt-2 text-xs">Loading recipes...</p>
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-500 text-sm">
                    No recipes found. Create one to begin automating your live inventory deduction.
                  </td>
                </tr>
              ) : (
                filtered.map(r => (
                  <tr key={r.id} className="hover:bg-slate-800/20 transition-colors">
                    <td className="font-semibold text-white">
                      <div className="flex items-center gap-2">
                        <ChefHat className="h-4 w-4 text-slate-400" />
                        <span>{r.name}</span>
                      </div>
                    </td>
                    <td className="text-xs">
                      {r.menu_item_name ? (
                        <div className="space-y-0.5">
                          <span className="text-slate-200">{r.menu_item_name}</span>
                          {r.variant_id && (
                            <span className="block text-[10px] font-medium text-brand-400 uppercase tracking-wide">
                              Variant Override
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-slate-500 italic">Standalone Recipe</span>
                      )}
                    </td>
                    <td className="text-xs text-slate-300">
                      {r.yield_qty} {r.yield_unit}
                    </td>
                    <td>
                      <span className="inline-flex items-center gap-1 rounded bg-blue-500/10 px-2 py-0.5 text-xs font-semibold text-blue-400">
                        <Beaker className="h-3 w-3" /> {r.ingredient_count} ingredient{r.ingredient_count !== 1 && 's'}
                      </span>
                    </td>
                    <td>
                      <button
                        onClick={() => toggleActive.mutate({ id: r.id, is_active: !r.is_active })}
                        className={
                          r.is_active
                            ? 'inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-xs font-semibold text-emerald-400 border border-emerald-500/20'
                            : 'inline-flex items-center gap-1 rounded-full bg-slate-800 px-2 py-0.5 text-xs font-semibold text-slate-400 border border-slate-700'
                        }
                        title="Click to toggle status"
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${r.is_active ? 'bg-emerald-400' : 'bg-slate-500'}`} />
                        {r.is_active ? 'Active' : 'Inactive'}
                      </button>
                    </td>
                    <td className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => {
                            setEditingRecipeId(r.id);
                            setIsFormOpen(true);
                          }}
                          className="btn btn-ghost btn-icon btn-sm text-slate-400 hover:text-white"
                          title="Edit Recipe"
                        >
                          <Pencil className="h-3.5 w-3.5 text-brand-400" />
                        </button>
                        <button
                          onClick={() => {
                            if (confirm('Are you sure you want to delete this recipe?')) {
                              remove.mutate(r.id);
                            }
                          }}
                          className="btn btn-ghost btn-icon btn-sm text-slate-500 hover:text-red-400"
                          title="Delete Recipe"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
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
