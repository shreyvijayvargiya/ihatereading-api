import { lazy, Suspense, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Skeleton, Drawer, EntityDetail } from './ui';
import { q } from '../lib/api';
import { cn } from '../lib/cn';

const AtlasMap = lazy(() => import('./AtlasMap')); // MapLibre is ~800 KB: only loaded when a map is actually shown
const fetchJson = (u) => fetch(u).then((r) => r.json());

export function IndicatorPicker({ value, onChange, indicators }) {
  return <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Indicator">{indicators?.map((i) => <button key={i.id} role="radio" aria-checked={value === i.id} onClick={() => onChange(i.id)} className={cn('rounded-full border px-3 py-1 text-xs transition-colors', value === i.id ? 'border-accent bg-accent text-bg' : 'border-line text-mute hover:text-ink')}>{i.label}{i.coverage.startsWith('0/') && <span className="ml-1 opacity-60">·none</span>}</button>)}</div>;
}

export default function MapView({ indicator, state, city, onState, onCity, className, withDrawer = true, withControls = true }) {
  const meta = useQuery(q.meta()).data;
  const geo = useQuery({ queryKey: ['geo-states'], queryFn: () => fetchJson('/api/geo/states.geojson'), staleTime: Infinity }).data;
  const cities = useQuery({ queryKey: ['geo-cities'], queryFn: () => fetchJson('/api/geo/cities.geojson'), staleTime: Infinity }).data; // regional split available via ?state=
  const ind = useQuery(q.indicator(indicator)).data;
  const [layers, setLayers] = useState({ states: true, cities: true, ranks: true });
  const values = useMemo(() => { if (!ind) return null; const byId = Object.fromEntries(ind.ranking.map((r) => [r.entityId, r.value])); return byId; }, [ind]);
  const selected = city ?? state;
  const label = meta?.indicators.find((i) => i.id === indicator);
  return (
    <div className={cn('relative overflow-hidden bg-surface2', className)}>
      <Suspense fallback={<Skeleton className="h-full w-full rounded-none" />}>
        <AtlasMap className="absolute inset-0" statesGeo={geo} cities={cities} values={values} indicator={label} ranking={ind?.ranking} selectedState={state} selectedCity={city} layers={layers} onState={onState} onCity={onCity} />
      </Suspense>
      {withControls && <details className="group absolute left-3 top-3 z-10 max-w-[230px] rounded-xl border border-line bg-surface/95 p-3 text-xs shadow backdrop-blur" open={typeof matchMedia !== 'undefined' && matchMedia('(min-width:1024px)').matches}>
        <summary className="cursor-pointer select-none font-semibold">Layers & legend</summary><div className="mt-2 space-y-2">
        {[['states', 'State boundaries'], ['cities', 'City markers'], ['ranks', 'Rank labels']].map(([k, l]) => <label key={k} className="flex items-center gap-2"><input type="checkbox" checked={layers[k]} onChange={(e) => setLayers((s) => ({ ...s, [k]: e.target.checked }))} />{l}</label>)}
        <div className="border-t border-line pt-2 text-mute">District boundaries: no geometry loaded yet</div>
        {ind && <div className="border-t border-line pt-2"><div className="text-mute">{ind.available}/{ind.total} states have {label?.label} data</div>{ind.available === 0 ? <div className="text-amber-600">Nothing to colour: data not collected.</div> : <div className="mt-1 h-2 w-40 rounded" style={{ background: 'linear-gradient(90deg,var(--ramp-lo),var(--ramp-hi))' }} />}</div>}
      </div></details>}
      {withDrawer && <Drawer open={!!selected} onClose={() => (city ? onCity(null) : onState(null))} title="Details"><EntityDetail id={selected} indicator={indicator} /></Drawer>}
    </div>
  );
}
