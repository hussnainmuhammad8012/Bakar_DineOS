'use client';

/**
 * Brand Menu Editor Component
 * Part of D-003 Brand-Level Menu Manager
 * 
 * Allows brand HQ to edit draft menu with categories, items, variants, and modifiers
 */

import { useState, useEffect } from 'react';
import { apiClient } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Plus, Trash2, Save, GripVertical } from 'lucide-react';

interface Category {
  id?: string;
  name: string;
  description?: string;
  imageUrl?: string;
  colorHex?: string;
  sortOrder: number;
}

interface MenuItem {
  id?: string;
  categoryId: string;
  name: string;
  description?: string;
  basePricePkr: number;
  sku?: string;
  hasVariants: boolean;
  sortOrder: number;
}

interface Variant {
  id?: string;
  menuItemId: string;
  name: string;
  pricePkr: number;
  sku?: string;
  sortOrder: number;
}

interface ModifierGroup {
  id?: string;
  name: string;
  isRequired: boolean;
  minSelections: number;
  maxSelections: number;
}

interface Modifier {
  id?: string;
  groupId: string;
  name: string;
  pricePkr: number;
  sortOrder: number;
}

interface DraftMenu {
  id: string;
  brandId: string;
  categories: Category[];
  items: MenuItem[];
  variants: Variant[];
  modifierGroups: ModifierGroup[];
  modifiers: Modifier[];
}

interface BrandMenuEditorProps {
  brandId: string;
}

export function BrandMenuEditor({ brandId }: BrandMenuEditorProps) {
  const [draft, setDraft] = useState<DraftMenu | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState('categories');

  useEffect(() => {
    loadDraft();
  }, [brandId]);

  const loadDraft = async () => {
    try {
      setLoading(true);
      const response = await apiClient.get<{ data: any }>(`/brands/${brandId}/menu/draft`);
      const draftData = response.data;
      
      setDraft({
        id: draftData.id,
        brandId: draftData.brand_id,
        categories: draftData.snapshot_json?.categories || [],
        items: draftData.snapshot_json?.items || [],
        variants: draftData.snapshot_json?.variants || [],
        modifierGroups: draftData.snapshot_json?.modifierGroups || [],
        modifiers: draftData.snapshot_json?.modifiers || [],
      });
    } catch (error) {
      console.error('Failed to load draft:', error);
    } finally {
      setLoading(false);
    }
  };

  const saveDraft = async () => {
    if (!draft) return;

    try {
      setSaving(true);
      await apiClient.put(`/brands/${brandId}/menu/draft`, {
        categories: draft.categories,
        items: draft.items,
        variants: draft.variants,
        modifierGroups: draft.modifierGroups,
        modifiers: draft.modifiers,
      });
      alert('Draft saved successfully!');
    } catch (error) {
      console.error('Failed to save draft:', error);
      alert('Failed to save draft');
    } finally {
      setSaving(false);
    }
  };

  // Category Management
  const addCategory = () => {
    if (!draft) return;
    const newCategory: Category = {
      id: `temp-${Date.now()}`,
      name: 'New Category',
      sortOrder: draft.categories.length,
    };
    setDraft({ ...draft, categories: [...draft.categories, newCategory] });
  };

  const updateCategory = (index: number, updates: Partial<Category>) => {
    if (!draft) return;
    const categories = [...draft.categories];
    categories[index] = { ...categories[index], ...(updates as any) };
    setDraft({ ...draft, categories });
  };

  const deleteCategory = (index: number) => {
    if (!draft) return;
    const categories = draft.categories.filter((_, i) => i !== index);
    setDraft({ ...draft, categories });
  };

  // Item Management
  const addItem = () => {
    if (!draft || draft.categories.length === 0) {
      alert('Please create a category first');
      return;
    }
    const newItem: MenuItem = {
      id: `temp-${Date.now()}`,
      categoryId: draft.categories[0]?.id || `temp-${Date.now()}-cat`,
      name: 'New Item',
      basePricePkr: 0,
      hasVariants: false,
      sortOrder: draft.items.length,
    };
    setDraft({ ...draft, items: [...draft.items, newItem] });
  };

  const updateItem = (index: number, updates: Partial<MenuItem>) => {
    if (!draft) return;
    const items = [...draft.items];
    items[index] = { ...items[index], ...(updates as any) };
    setDraft({ ...draft, items });
  };

  const deleteItem = (index: number) => {
    if (!draft) return;
    const items = draft.items.filter((_, i) => i !== index);
    setDraft({ ...draft, items });
  };

  // Variant Management
  const addVariant = (itemId: string) => {
    if (!draft) return;
    const newVariant: Variant = {
      id: `temp-${Date.now()}`,
      menuItemId: itemId,
      name: 'New Variant',
      pricePkr: 0,
      sortOrder: draft.variants.filter(v => v.menuItemId === itemId).length,
    };
    setDraft({ ...draft, variants: [...draft.variants, newVariant] });
  };

  const updateVariant = (index: number, updates: Partial<Variant>) => {
    if (!draft) return;
    const variants = [...draft.variants];
    variants[index] = { ...variants[index], ...(updates as any) };
    setDraft({ ...draft, variants });
  };

  const deleteVariant = (index: number) => {
    if (!draft) return;
    const variants = draft.variants.filter((_, i) => i !== index);
    setDraft({ ...draft, variants });
  };

  // Modifier Group Management
  const addModifierGroup = () => {
    if (!draft) return;
    const newGroup: ModifierGroup = {
      id: `temp-${Date.now()}`,
      name: 'New Modifier Group',
      isRequired: false,
      minSelections: 0,
      maxSelections: 1,
    };
    setDraft({ ...draft, modifierGroups: [...draft.modifierGroups, newGroup] });
  };

  const updateModifierGroup = (index: number, updates: Partial<ModifierGroup>) => {
    if (!draft) return;
    const groups = [...draft.modifierGroups];
    groups[index] = { ...groups[index], ...(updates as any) };
    setDraft({ ...draft, modifierGroups: groups });
  };

  const deleteModifierGroup = (index: number) => {
    if (!draft) return;
    const groups = draft.modifierGroups.filter((_, i) => i !== index);
    setDraft({ ...draft, modifierGroups: groups });
  };

  // Modifier Management
  const addModifier = (groupId: string) => {
    if (!draft) return;
    const newModifier: Modifier = {
      id: `temp-${Date.now()}`,
      groupId,
      name: 'New Modifier',
      pricePkr: 0,
      sortOrder: draft.modifiers.filter(m => m.groupId === groupId).length,
    };
    setDraft({ ...draft, modifiers: [...draft.modifiers, newModifier] });
  };

  const updateModifier = (index: number, updates: Partial<Modifier>) => {
    if (!draft) return;
    const modifiers = [...draft.modifiers];
    modifiers[index] = { ...modifiers[index], ...(updates as any) };
    setDraft({ ...draft, modifiers });
  };

  const deleteModifier = (index: number) => {
    if (!draft) return;
    const modifiers = draft.modifiers.filter((_, i) => i !== index);
    setDraft({ ...draft, modifiers });
  };

  if (loading) {
    return <div className="p-8">Loading draft menu...</div>;
  }

  if (!draft) {
    return <div className="p-8">Failed to load draft menu</div>;
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold">Brand Menu Editor</h1>
        <Button onClick={saveDraft} disabled={saving}>
          <Save className="mr-2 h-4 w-4" />
          {saving ? 'Saving...' : 'Save Draft'}
        </Button>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="categories">Categories ({draft.categories.length})</TabsTrigger>
          <TabsTrigger value="items">Items ({draft.items.length})</TabsTrigger>
          <TabsTrigger value="modifiers">Modifiers ({draft.modifierGroups.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="categories" className="space-y-4">
          <Button onClick={addCategory}>
            <Plus className="mr-2 h-4 w-4" />
            Add Category
          </Button>

          {draft.categories.map((category, index) => (
            <Card key={category.id || index}>
              <CardHeader>
                <CardTitle className="flex justify-between items-center">
                  <span>Category {index + 1}</span>
                  <Button variant="destructive" size="sm" onClick={() => deleteCategory(index)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label>Name</Label>
                  <Input
                    value={category.name}
                    onChange={(e) => updateCategory(index, { name: e.target.value })}
                  />
                </div>
                <div>
                  <Label>Description</Label>
                  <Textarea
                    value={category.description || ''}
                    onChange={(e) => updateCategory(index, { description: e.target.value })}
                  />
                </div>
                <div>
                  <Label>Sort Order</Label>
                  <Input
                    type="number"
                    value={category.sortOrder}
                    onChange={(e) => updateCategory(index, { sortOrder: parseInt(e.target.value) })}
                  />
                </div>
              </CardContent>
            </Card>
          ))}
        </TabsContent>

        <TabsContent value="items" className="space-y-4">
          <Button onClick={addItem}>
            <Plus className="mr-2 h-4 w-4" />
            Add Item
          </Button>

          {draft.items.map((item, index) => (
            <Card key={item.id || index}>
              <CardHeader>
                <CardTitle className="flex justify-between items-center">
                  <span>{item.name}</span>
                  <Button variant="destructive" size="sm" onClick={() => deleteItem(index)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Name</Label>
                    <Input
                      value={item.name}
                      onChange={(e) => updateItem(index, { name: e.target.value })}
                    />
                  </div>
                  <div>
                    <Label>Category</Label>
                    <select
                      className="w-full border rounded p-2"
                      value={item.categoryId}
                      onChange={(e) => updateItem(index, { categoryId: e.target.value })}
                    >
                      {draft.categories.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <Label>Description</Label>
                  <Textarea
                    value={item.description || ''}
                    onChange={(e) => updateItem(index, { description: e.target.value })}
                  />
                </div>
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <Label>Base Price (PKR)</Label>
                    <Input
                      type="number"
                      value={item.basePricePkr}
                      onChange={(e) => updateItem(index, { basePricePkr: parseFloat(e.target.value) })}
                    />
                  </div>
                  <div>
                    <Label>SKU</Label>
                    <Input
                      value={item.sku || ''}
                      onChange={(e) => updateItem(index, { sku: e.target.value })}
                    />
                  </div>
                  <div>
                    <Label>Has Variants</Label>
                    <input
                      type="checkbox"
                      checked={item.hasVariants}
                      onChange={(e) => updateItem(index, { hasVariants: e.target.checked })}
                      className="mt-2"
                    />
                  </div>
                </div>

                {item.hasVariants && (
                  <div className="border-t pt-4 mt-4">
                    <div className="flex justify-between items-center mb-2">
                      <Label>Variants</Label>
                      <Button size="sm" onClick={() => addVariant(item.id!)}>
                        <Plus className="h-3 w-3 mr-1" />
                        Add Variant
                      </Button>
                    </div>
                    {draft.variants
                      .filter((v) => v.menuItemId === item.id)
                      .map((variant, vIndex) => {
                        const globalIndex = draft.variants.findIndex((v) => v.id === variant.id);
                        return (
                          <div key={variant.id} className="flex gap-2 mb-2">
                            <Input
                              placeholder="Variant name"
                              value={variant.name}
                              onChange={(e) => updateVariant(globalIndex, { name: e.target.value })}
                            />
                            <Input
                              type="number"
                              placeholder="Price"
                              value={variant.pricePkr}
                              onChange={(e) =>
                                updateVariant(globalIndex, { pricePkr: parseFloat(e.target.value) })
                              }
                            />
                            <Button
                              variant="destructive"
                              size="sm"
                              onClick={() => deleteVariant(globalIndex)}
                            >
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          </div>
                        );
                      })}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </TabsContent>

        <TabsContent value="modifiers" className="space-y-4">
          <Button onClick={addModifierGroup}>
            <Plus className="mr-2 h-4 w-4" />
            Add Modifier Group
          </Button>

          {draft.modifierGroups.map((group, index) => (
            <Card key={group.id || index}>
              <CardHeader>
                <CardTitle className="flex justify-between items-center">
                  <span>{group.name}</span>
                  <Button variant="destructive" size="sm" onClick={() => deleteModifierGroup(index)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Group Name</Label>
                    <Input
                      value={group.name}
                      onChange={(e) => updateModifierGroup(index, { name: e.target.value })}
                    />
                  </div>
                  <div>
                    <Label>Required</Label>
                    <input
                      type="checkbox"
                      checked={group.isRequired}
                      onChange={(e) => updateModifierGroup(index, { isRequired: e.target.checked })}
                      className="mt-2"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Min Selections</Label>
                    <Input
                      type="number"
                      value={group.minSelections}
                      onChange={(e) =>
                        updateModifierGroup(index, { minSelections: parseInt(e.target.value) })
                      }
                    />
                  </div>
                  <div>
                    <Label>Max Selections</Label>
                    <Input
                      type="number"
                      value={group.maxSelections}
                      onChange={(e) =>
                        updateModifierGroup(index, { maxSelections: parseInt(e.target.value) })
                      }
                    />
                  </div>
                </div>

                <div className="border-t pt-4 mt-4">
                  <div className="flex justify-between items-center mb-2">
                    <Label>Modifiers</Label>
                    <Button size="sm" onClick={() => addModifier(group.id!)}>
                      <Plus className="h-3 w-3 mr-1" />
                      Add Modifier
                    </Button>
                  </div>
                  {draft.modifiers
                    .filter((m) => m.groupId === group.id)
                    .map((modifier) => {
                      const globalIndex = draft.modifiers.findIndex((m) => m.id === modifier.id);
                      return (
                        <div key={modifier.id} className="flex gap-2 mb-2">
                          <Input
                            placeholder="Modifier name"
                            value={modifier.name}
                            onChange={(e) => updateModifier(globalIndex, { name: e.target.value })}
                          />
                          <Input
                            type="number"
                            placeholder="Price"
                            value={modifier.pricePkr}
                            onChange={(e) =>
                              updateModifier(globalIndex, { pricePkr: parseFloat(e.target.value) })
                            }
                          />
                          <Button
                            variant="destructive"
                            size="sm"
                            onClick={() => deleteModifier(globalIndex)}
                          >
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </div>
                      );
                    })}
                </div>
              </CardContent>
            </Card>
          ))}
        </TabsContent>
      </Tabs>
    </div>
  );
}
