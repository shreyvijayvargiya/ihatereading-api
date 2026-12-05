import { lazy, Suspense, useMemo } from 'react';
import { Link, useNavigate, useParams, useSearch } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { Icon, Card, Skeleton, Stagger, Rise, ConfidenceBadge, EntityDetail } from '../components/ui';
import MapView, { IndicatorPicker } from '../components/MapView';
import { q, fmt, fmtC, entityPath } from '../lib/api';
import { ArrowRight01Icon } from '@hugeicons/core-free-icons';

const EChart = lazy(() => import('../components/EChart'));
const Chart = (p) => <Suspense fallback={<Skeleton className="h-72 w-full" />}><EChart {...p} /></Suspense>;
const Wrap = ({ children, className = '' }) => <div className={`mx-auto w-full max-w-6xl px-4 py-8 lg:px-8 ${className}`}>{children}</div>;
const H1 = ({ children, sub }) => <header className="mb-6"><h1 className="font-serif text-3xl font-semibold tracking-tight sm:text-4xl">{children}</h1>{sub && <p className="mt-2 max-w-2xl text-mute">{sub}</p>}</header>;

const barOption = (rows, ind) => ({ grid: { left: 130, right: 24, top: 8, bottom: 24 }, tooltip: { trigger: 'axis', valueFormatter: (v) => fmt(v, ind) }, xAxis: { type: 'value', axisLabel: { formatter: (v) => fmtC(v, ind) } }, yAxis: { type: 'category', inverse: true, data: rows.map((r) => r.name), axisLabel: { width: 120, overflow: 'truncate' } }, series: [{ type: 'bar', data: rows.map((r) => r.value), itemStyle: { color: '#c8602a', borderRadius: [0, 3, 3, 0] }, emphasis: { itemStyle: { color: '#e8935a' } } }] });

function useIndicatorSearch() {
  const s = useSearch({ strict: false }); const navigate = useNavigate();
  const set = (patch) => navigate({ to: '.', search: (p) => ({ ...p, ...patch }), replace: true });
  return [s, set];
}

export function Home() {
  const meta = useQuery(q.meta()).data; const navigate = useNavigate();
  const pop = useQuery(q.indicator('population')).data; const datasets = useQuery(q.datasets()).data;
  return (
    <div>
      <section className="border-b border-line">
        <Wrap className="grid gap-8 lg:grid-cols-[1fr_1.15fr] lg:items-center">
          <Stagger>
            <Rise><p className="mb-3 text-xs font-semibold uppercase tracking-[.2em] text-accent">Atlas · Encyclopedia · Research</p></Rise>
            <Rise><h1 className="font-serif text-4xl font-semibold leading-tight sm:text-5xl">India, explored through places, people and evidence.</h1></Rise>
            <Rise><p className="mt-4 max-w-xl text-mute">States, districts and cities on a real map, with every statistic carrying its source, year, scope and confidence. Where we have no data, we say so.</p></Rise>
            <Rise><div className="mt-6 flex gap-3"><Link to="/explore" className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-bg">Open the map</Link><Link to="/india" className="rounded-lg border border-line px-4 py-2 text-sm">Read about India</Link></div></Rise>
            {meta && <Rise><dl className="mt-8 grid grid-cols-3 gap-4 text-sm">{[['States & UTs', meta.counts.states], ['Cities', meta.counts.cities], ['Articles', meta.counts.articles]].map(([k, v]) => <div key={k}><dd className="font-serif text-2xl font-semibold">{v}</dd><dt className="text-mute">{k}</dt></div>)}</dl></Rise>}
          </Stagger>
          <div className="h-[380px] overflow-hidden rounded-2xl border border-line lg:h-[480px]"><MapView className="h-full" indicator="population" withDrawer={false} withControls={false} onState={(id) => navigate({ to: '/states/$state', params: { state: id } })} onCity={(id) => navigate({ to: '/cities/$city', params: { city: id } })} /></div>
        </Wrap>
      </section>
      <Wrap>
        <h2 className="mb-3 font-serif text-xl font-semibold">Explore by category</h2>
        <Stagger className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{meta?.categories.map((c) => <Rise key={c.id}><Link to="/categories/$category" params={{ category: c.id }} className="block h-full rounded-xl border border-line bg-surface p-4 transition-colors hover:border-accent"><div className="font-medium">{c.name}</div><p className="mt-1 text-xs text-mute">{c.description}</p></Link></Rise>)}</Stagger>
      </Wrap>
      <Wrap className="grid gap-8 pt-0 lg:grid-cols-2">
        <section><div className="mb-3 flex items-end justify-between"><h2 className="font-serif text-xl font-semibold">Featured statistic · Population</h2><Link to="/rankings" search={{ indicator: 'population' }} className="text-sm text-accent">All rankings <Icon i={ArrowRight01Icon} size={14} className="inline" /></Link></div>
          <Card className="p-4">{pop ? <><p className="mb-2 text-xs text-mute">Census 2011 · state scope · boundaries as of 2011 · confidence A (verification pending)</p><Chart option={barOption(pop.ranking.slice(0, 8), pop.indicator)} className="h-72 w-full" /></> : <Skeleton className="h-72" />}</Card></section>
        <section><h2 className="mb-3 font-serif text-xl font-semibold">Recently updated datasets</h2>
          <Card className="divide-y divide-line">{datasets?.map((d) => <Link key={d.id} to="/rankings" search={{ indicator: d.id }} className="flex items-center justify-between px-4 py-3 text-sm hover:bg-surface2"><span>{d.label}</span><span className={d.records ? 'text-ink' : 'text-mute'}>{d.records ? `${d.records} records` : 'not collected'}</span></Link>)}</Card></section>
      </Wrap>
      <Wrap className="pt-0"><h2 className="mb-3 font-serif text-xl font-semibold">Discover</h2>
        <div className="flex flex-wrap gap-2">{[['Maharashtra vs Tamil Nadu', 'IN-maharashtra,IN-tamil-nadu'], ['Uttar Pradesh vs Bihar', 'IN-uttar-pradesh,IN-bihar'], ['Kerala vs Goa', 'IN-kerala,IN-goa']].map(([l, ids]) => <Link key={ids} to="/compare" search={{ ids }} className="rounded-full border border-line px-3 py-1.5 text-sm hover:border-accent">{l}</Link>)}</div></Wrap>
    </div>
  );
}

export function Explore() {
  const [s, set] = useIndicatorSearch(); const meta = useQuery(q.meta()).data; const ind = s.indicator ?? 'population';
  return (
    <div className="flex h-[calc(100dvh-3.5rem)] flex-col">
      <div className="border-b border-line px-4 py-2"><IndicatorPicker value={ind} onChange={(i) => set({ indicator: i })} indicators={meta?.indicators} /></div>
      <MapView className="min-h-0 flex-1" indicator={ind} state={s.state} city={s.city} onState={(id) => set({ state: id ?? undefined, city: undefined })} onCity={(id) => set({ city: id ?? undefined })} />
    </div>
  );
}

export function Article({ id, fallbackTitle }) {
  const a = useQuery(q.article(id));
  if (a.isPending) return <div className="space-y-3"><Skeleton className="h-8 w-1/2" /><Skeleton className="h-4" /><Skeleton className="h-4 w-5/6" /></div>;
  if (a.error) return <p className="text-mute">No article for {fallbackTitle ?? id} yet.</p>;
  return <article><div className="prose-atlas" dangerouslySetInnerHTML={{ __html: a.data.html }} /><p className="mt-6 text-xs text-mute">Last updated {a.data.frontmatter.lastUpdated}{a.data.frontmatter.generated && ' · generated from structured data'}</p></article>;
}

/** Shared entity template: state / district / city. */
function EntityPage({ id }) {
  const e = useQuery(q.entity(id)); const navigate = useNavigate();
  if (e.error?.status === 404) return <Wrap><H1>Not found</H1><p className="text-mute">No entity “{id}”. <Link to="/explore" className="text-accent">Back to the map</Link></p></Wrap>;
  const d = e.data; const ent = d?.entity;
  const stateRank = useQuery(q.indicator('population')).data;
  const rankRow = stateRank?.ranking.find((r) => r.entityId === id);
  return (
    <Wrap className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div>
        <nav aria-label="Breadcrumb" className="mb-3 text-xs text-mute"><Link to="/india" className="hover:text-ink">India</Link>{d?.parent && <> / <Link {...entityPath(d.parent)} className="hover:text-ink">{d.parent.name}</Link></>}{ent && <> / {ent.name}</>}</nav>
        <H1>{ent?.name ?? <Skeleton className="h-10 w-64" />}</H1>
        <Article id={id} fallbackTitle={ent?.name} />
        {rankRow && <Card className="mt-8 p-4"><h2 className="mb-1 font-semibold">Population rank</h2><p className="mb-2 text-sm text-mute">#{rankRow.rank} of {stateRank.available} states with data (Census 2011).</p><Chart option={barOption(stateRank.ranking.slice(0, 10).concat(rankRow.rank > 10 ? [rankRow] : []), stateRank.indicator)} className="h-80 w-full" /></Card>}
        {d?.observations.length > 0 && <section className="mt-8"><h2 className="mb-2 font-semibold">References & provenance</h2><div className="overflow-x-auto rounded-lg border border-line"><table className="w-full text-sm"><thead className="bg-surface2 text-left text-xs text-mute"><tr><th className="p-2">Indicator</th><th>Value</th><th>Year</th><th>Scope</th><th>Publisher</th><th>Confidence</th></tr></thead><tbody>{d.observations.map((o, i) => <tr key={i} className="border-t border-line"><td className="p-2">{o.indicatorId}</td><td>{fmt(o.value)} {o.unit}</td><td>{o.referenceYear}</td><td>{o.scope}</td><td><a className="text-accent underline" href={o.sourceUrl} target="_blank" rel="noreferrer">{o.publisher.split(',')[0]}</a></td><td><ConfidenceBadge c={o.confidence} v={o.verification} /></td></tr>)}</tbody></table></div><p className="mt-1 text-xs text-mute">Methodology: {d.observations[0].methodology}</p></section>}
      </div>
      <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
        {ent && ent.type !== 'district' && <div className="h-64 overflow-hidden rounded-xl border border-line"><MapView className="h-full" indicator="population" state={ent.type === 'state' ? id : ent.stateId} city={ent.type === 'city' ? undefined : undefined} withDrawer={false} withControls={false} onState={(sid) => navigate({ to: '/states/$state', params: { state: sid } })} onCity={(cid) => navigate({ to: '/cities/$city', params: { city: cid } })} /></div>}
        <Card className="p-4"><h2 className="mb-3 text-xs font-semibold uppercase tracking-wide text-mute">Quick facts</h2><EntityDetail id={id} /></Card>
      </aside>
    </Wrap>
  );
}
export const StatePage = () => <EntityPage id={useParams({ strict: false }).state} />;
export const DistrictPage = () => <EntityPage id={useParams({ strict: false }).district} />;
export const CityPage = () => <EntityPage id={useParams({ strict: false }).city} />;

export const India = () => { const states = useQuery(q.states()).data; return <Wrap><H1>India</H1><Article id="IN" /><h2 className="mb-3 mt-10 font-serif text-xl font-semibold">All states and union territories</h2><Stagger className="grid gap-2 sm:grid-cols-3">{states?.map((s) => <Rise key={s.id}><Link to="/states/$state" params={{ state: s.id }} className="block rounded-lg border border-line px-3 py-2 text-sm hover:border-accent">{s.name}</Link></Rise>)}</Stagger></Wrap>; };
export const States = () => { const states = useQuery(q.states('population')).data; return <Wrap><H1 sub="Population is Census 2011; blank means not collected.">States and union territories</H1><Card className="divide-y divide-line">{states?.map((s) => <Link key={s.id} to="/states/$state" params={{ state: s.id }} className="flex justify-between px-4 py-2.5 text-sm hover:bg-surface2"><span>{s.name}{!s.hasGeometry && <span className="ml-2 text-xs text-mute">no polygon</span>}</span><span className="text-mute">{fmt(s.value)}</span></Link>)}</Card></Wrap>; };

export function Rankings() {
  const [s, set] = useIndicatorSearch(); const meta = useQuery(q.meta()).data; const id = s.indicator ?? 'population'; const level = s.level ?? 'state'; const r = useQuery(q.indicator(id, level)).data; const city = level === 'city';
  return <Wrap><H1 sub="Ranked from the best available official record per state. Modelled values are never mixed with official ones silently.">Rankings</H1>
    <div className="flex flex-wrap items-center gap-3"><div role="group" aria-label="Ranking level" className="inline-flex rounded-xl border border-line bg-surface p-1 text-sm">{['state', 'city'].map((l) => <button key={l} onClick={() => set({ indicator: id, level: l })} aria-pressed={level === l} className={'rounded-lg px-3 py-1.5 font-medium ' + (level === l ? 'bg-accent text-white dark:text-gray-900' : 'text-ink hover:bg-surface2')}>{l === 'state' ? 'States / UTs' : 'Cities'}</button>)}</div>
    <IndicatorPicker value={id} onChange={(i) => set({ indicator: i, level })} indicators={meta?.indicators?.filter((i) => !i.levels || i.levels.includes(level))} /></div>
    {r && (r.available === 0 ? <Card className="mt-6 p-6 text-mute">No {r.indicator.label} data has been collected for {city ? 'cities' : 'states'} yet ({r.total} {city ? 'cities' : 'states'} missing). Run the collection pipeline (`npm run collect:loop`) to add sourced records.</Card> : <div className="mt-6 grid gap-6 lg:grid-cols-2"><Card className="p-4"><Chart option={barOption(r.ranking.slice(0, 15), r.indicator)} className="h-[480px] w-full" /></Card>
      <Card className="overflow-x-auto"><table className="w-full text-sm"><thead className="bg-surface2 text-left text-xs text-mute"><tr><th className="p-2">#</th><th>{city ? 'City' : 'State'}</th><th>Value</th><th>Year</th><th>Conf.</th><th>Source</th></tr></thead><tbody>{r.ranking.map((x) => <tr key={x.entityId} className="border-t border-line"><td className="p-2 text-mute">{x.rank}</td><td><Link to={city ? '/cities/$city' : '/states/$state'} params={city ? { city: x.entityId } : { state: x.entityId }} className="hover:text-accent">{x.name}</Link>{x.conflicting && <span title="Sources disagree" className="ml-1 text-amber-600">⚠</span>}</td><td>{fmt(x.value, r.indicator)}</td><td>{x.referenceYear}</td><td><ConfidenceBadge c={x.confidence} v={x.verification} /></td><td className="max-w-[220px] truncate pr-2">{x.sourceUrl?.startsWith('http') ? <a href={x.sourceUrl} target="_blank" rel="noreferrer" className="text-accent underline" title={x.sourceUrl}>{x.publisher?.split(' (')[0] ?? x.sourceId}</a> : x.sourceId}</td></tr>)}</tbody></table></Card></div>)}</Wrap>;
}

export function Compare() {
  const [s, set] = useIndicatorSearch(); const ids = s.ids ?? 'IN-maharashtra,IN-tamil-nadu'; const states = useQuery(q.states()).data; const cmp = useQuery(q.compare(ids)).data; const meta = useQuery(q.meta()).data;
  const list = ids.split(',');
  const toggle = (id) => set({ ids: (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]).slice(-4).join(',') || undefined });
  const withData = meta?.indicators.filter((i) => cmp?.some((c) => c.values[i.id]));
  return <Wrap><H1 sub="Pick up to four states. Indicators with no data for any of them are listed as unavailable.">Compare</H1>
    <div className="mb-6 flex max-h-40 flex-wrap gap-1.5 overflow-y-auto">{states?.map((st) => <button key={st.id} aria-pressed={list.includes(st.id)} onClick={() => toggle(st.id)} className={`rounded-full border px-2.5 py-1 text-xs ${list.includes(st.id) ? 'border-accent bg-accent text-bg' : 'border-line text-mute'}`}>{st.name}</button>)}</div>
    {cmp && <div className="grid gap-6 lg:grid-cols-2">{withData?.map((i) => <Card key={i.id} className="p-4"><h2 className="mb-1 font-semibold">{i.label}</h2><Chart className="h-56 w-full" option={barOption(cmp.map((c) => ({ name: c.entity.name, value: c.values[i.id]?.value ?? 0 })), i)} /></Card>)}</div>}
    {cmp && withData?.length === 0 && <Card className="p-6 text-mute">No indicator has data for the selected states.</Card>}
    {meta && cmp && <p className="mt-4 text-sm text-mute">Unavailable for these states: {meta.indicators.filter((i) => !withData?.includes(i)).map((i) => i.label).join(', ') || 'none'}.</p>}</Wrap>;
}

export function Datasets() { const d = useQuery(q.datasets()).data; return <Wrap><H1 sub="Each indicator declares unit, scope and format. Records are provenance-complete observations.">Datasets</H1><Card className="overflow-x-auto"><table className="w-full text-sm"><thead className="bg-surface2 text-left text-xs text-mute"><tr><th className="p-3">Indicator</th><th>Unit</th><th>Scope</th><th>Records</th><th>Description</th></tr></thead><tbody>{d?.map((i) => <tr key={i.id} className="border-t border-line"><td className="p-3 font-medium">{i.label}</td><td>{i.unit}</td><td>{i.scope}</td><td>{i.records || <span className="text-mute">none</span>}</td><td className="text-mute">{i.description}</td></tr>)}</tbody></table></Card></Wrap>; }
export function Sources() {
  const d = useQuery(q.sources()).data; const when = (t) => (t ? new Date(t).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '—');
  return <Wrap><H1 sub="Every scraper registers the source it used. Sources are only ever added, never removed. Confidence: A official · B derived from official · C modelled/proxy · D unavailable.">Sources</H1>
    <div className="grid gap-3 md:grid-cols-2">{d?.map((s) => <Card key={s.id} className="p-4"><div className="flex items-start justify-between gap-3"><h2 className="font-medium">{s.title}</h2><span className="shrink-0 rounded bg-surface2 px-2 py-0.5 text-xs">{s.kind}</span></div><p className="text-sm text-mute">{s.publisher}</p>{s.url.startsWith('http') && <a href={s.url} target="_blank" rel="noreferrer" className="break-all text-sm text-accent underline">{s.url}</a>}{s.notes && <p className="mt-1 text-xs text-mute">{s.notes}</p>}
      <dl className="mt-3 grid grid-cols-3 gap-2 border-t border-line pt-3 text-xs"><div><dt className="text-mute">Records</dt><dd className="font-medium">{new Intl.NumberFormat('en-IN').format(s.records ?? 0)}</dd></div><div><dt className="text-mute">Scraper runs</dt><dd className="font-medium">{s.runs ?? '—'}</dd></div><div><dt className="text-mute">Last scraped</dt><dd className="font-medium">{when(s.lastScrapedAt)}</dd></div></dl>{s.scraper && <p className="mt-2 text-xs text-mute">Scraper: <code>{s.scraper}</code></p>}</Card>)}</div></Wrap>;
}
export function Category() {
  const { category } = useParams({ strict: false }); const meta = useQuery(q.meta()).data; const c = meta?.categories.find((x) => x.id === category);
  return <Wrap><H1>{c?.name ?? 'Category'}</H1><Article id={'cat-' + category} /><h2 className="mb-2 mt-8 font-semibold">Indicators in this category</h2><div className="flex flex-wrap gap-2">{meta?.indicators.filter((i) => i.category === category).map((i) => <Link key={i.id} to="/rankings" search={{ indicator: i.id }} className="rounded-full border border-line px-3 py-1 text-sm hover:border-accent">{i.label} · {i.coverage} states</Link>)}</div></Wrap>;
}
