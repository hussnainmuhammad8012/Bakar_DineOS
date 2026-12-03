'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, ChevronRight, Plus, Search, Tags } from 'lucide-react';
import { apiClient } from '@/lib/api-client';

interface Brand {
  id: string;
  name: string;
  slug: string;
  logo_url: string | null;
  is_active: boolean;
  created_at?: string;
}

interface BrandsResponse {
  data: Brand[];
}

function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export default function BrandsPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [formError, setFormError] = useState('');

  const brandsQuery = useQuery({
    queryKey: ['brands'],
    queryFn: () => apiClient.get<BrandsResponse>('/brands'),
  });

  const createBrand = useMutation({
    mutationFn: () =>
      apiClient.post<{ id: string }>('/brands', {
        name: name.trim(),
        slug: slug.trim(),
        is_active: true,
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['brands'] });
      setName('');
      setSlug('');
      setSlugTouched(false);
      setFormError('');
      setShowCreate(false);
    },
    onError: (error) => {
      setFormError(error instanceof Error ? error.message : 'Brand could not be created.');
    },
  });

  const brands = useMemo(() => {
    const rows = brandsQuery.data?.data ?? [];
    const term = search.trim().toLowerCase();
    return rows.filter((brand) =>
      brand.name.toLowerCase().includes(term) ||
      brand.slug.toLowerCase().includes(term),
    );
  }, [brandsQuery.data, search]);

  function updateName(value: string) {
    setName(value);
    if (!slugTouched) setSlug(slugify(value));
  }

  function submitCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError('');
    if (!name.trim() || !slug.trim()) {
      setFormError('Enter both a brand name and a URL slug.');
      return;
    }
    createBrand.mutate();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight" style={{ color: 'var(--color-text)' }}>
            Brands
          </h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--color-text-muted)' }}>
            Manage the brands operating under this business account.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate((open) => !open)}
          className="btn btn-primary inline-flex items-center gap-2"
        >
          <Plus className="h-4 w-4" />
          Add brand
        </button>
      </div>

      {showCreate && (
        <form onSubmit={submitCreate} className="card card-body max-w-2xl space-y-4">
          <div>
            <h2 className="font-semibold" style={{ color: 'var(--color-text)' }}>Create a brand</h2>
            <p className="mt-1 text-sm" style={{ color: 'var(--color-text-muted)' }}>
              Add a brand to manage its menu versions and outlet rollout.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-1 text-sm">
              <span style={{ color: 'var(--color-text-muted)' }}>Brand name</span>
              <input
                className="input w-full"
                value={name}
                onChange={(event) => updateName(event.target.value)}
                placeholder="e.g. Bakar"
                maxLength={120}
                required
              />
            </label>
            <label className="space-y-1 text-sm">
              <span style={{ color: 'var(--color-text-muted)' }}>URL slug</span>
              <input
                className="input w-full"
                value={slug}
                onChange={(event) => {
                  setSlugTouched(true);
                  setSlug(slugify(event.target.value));
                }}
                placeholder="e.g. bakar"
                maxLength={120}
                required
              />
            </label>
          </div>
          {formError && <p role="alert" className="text-sm text-red-400">{formError}</p>}
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={createBrand.isPending} className="btn btn-primary">
              {createBrand.isPending ? 'Creating…' : 'Create brand'}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowCreate(false);
                setFormError('');
              }}
              className="btn btn-secondary"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2" style={{ color: 'var(--color-text-muted)' }} />
        <input
          className="input w-full pl-10"
          placeholder="Search brands…"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </div>

      {brandsQuery.isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="skeleton h-36 rounded-brand" />
          ))}
        </div>
      ) : brandsQuery.isError ? (
        <div role="alert" className="rounded-brand border border-red-500/20 bg-red-500/5 p-4 text-sm text-red-400">
          Brands could not be loaded. Check your connection and account permissions, then refresh.
        </div>
      ) : brands.length === 0 ? (
        <div className="rounded-brand border border-slate-700/50 p-10 text-center">
          <Tags className="mx-auto h-9 w-9 text-slate-500" />
          <p className="mt-3 font-medium" style={{ color: 'var(--color-text)' }}>
            {search ? 'No matching brands' : 'No brands created yet'}
          </p>
          <p className="mt-1 text-sm" style={{ color: 'var(--color-text-muted)' }}>
            {search ? 'Try a different search term.' : 'Create your first brand to start managing its menu.'}
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {brands.map((brand) => (
            <Link
              key={brand.id}
              href={`/brands/${brand.id}/menu`}
              className="card card-body group block transition hover:border-brand-500/40"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-brand bg-brand-500/10">
                  {brand.logo_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={brand.logo_url} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <Building2 className="h-5 w-5 text-brand-400" />
                  )}
                </div>
                <span className={brand.is_active ? 'rounded-full bg-emerald-500/10 px-2 py-1 text-xs text-emerald-400' : 'rounded-full bg-slate-500/10 px-2 py-1 text-xs text-slate-400'}>
                  {brand.is_active ? 'Active' : 'Inactive'}
                </span>
              </div>
              <div className="mt-4 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="truncate font-semibold" style={{ color: 'var(--color-text)' }}>{brand.name}</h2>
                  <p className="mt-1 truncate text-xs" style={{ color: 'var(--color-text-muted)' }}>{brand.slug}</p>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-slate-500 transition group-hover:translate-x-1 group-hover:text-brand-400" />
              </div>
              <p className="mt-3 text-xs" style={{ color: 'var(--color-text-muted)' }}>
                Open brand menu management
              </p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
