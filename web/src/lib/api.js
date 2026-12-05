import { queryOptions } from '@tanstack/react-query';
const get = async (p) => { const r = await fetch('/api' + p); if (!r.ok) throw Object.assign(new Error(`${r.status} ${p}`), { status: r.status }); return r.json(); };
export const q = {
  meta: () => queryOptions({ queryKey: ['meta'], queryFn: () => get('/meta'), staleTime: 300_000 }),
  states: (indicator) => queryOptions({ queryKey: ['states', indicator], queryFn: () => get('/states' + (indicator ? `?indicator=${indicator}` : '')) }),
  indicator: (id, level = 'state') => queryOptions({ queryKey: ['indicator', id, level], queryFn: () => get(`/indicators/${id}?level=${level}`), enabled: !!id }),
  entity: (id) => queryOptions({ queryKey: ['entity', id], queryFn: () => get(`/entities/${id}`), enabled: !!id }),
  article: (id) => queryOptions({ queryKey: ['article', id], queryFn: () => get(`/articles/${id}`), enabled: !!id, retry: false }),
  cities: (state) => queryOptions({ queryKey: ['cities', state], queryFn: () => get('/cities' + (state ? `?state=${state}` : '')) }),
  search: (s) => queryOptions({ queryKey: ['search', s], queryFn: () => get(`/search?q=${encodeURIComponent(s)}`), enabled: s.length > 0, staleTime: 60_000 }),
  sources: () => queryOptions({ queryKey: ['sources'], queryFn: () => get('/sources') }),
  datasets: () => queryOptions({ queryKey: ['datasets'], queryFn: () => get('/datasets') }),
  compare: (ids) => queryOptions({ queryKey: ['compare', ids], queryFn: () => get(`/compare?ids=${ids}`), enabled: !!ids }),
};
export const fmt = (v, ind) => {
  if (v == null) return '—';
  if (ind?.format === 'currency-inr') return '₹' + new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 1 }).format(v) + ' cr';
  return new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(v);
};
export const fmtC = (v, ind) => (v == null ? '—' : ind?.format === 'currency-inr' ? fmt(v, ind) : new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 1 }).format(v));
export const entityPath = (e) => ({ to: e.type === 'city' ? '/cities/$city' : e.type === 'state' ? '/states/$state' : '/districts/$district', params: { [e.type === 'city' ? 'city' : e.type === 'state' ? 'state' : 'district']: e.id } });
