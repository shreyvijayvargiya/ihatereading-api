import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { Link } from '@tanstack/react-router';
import { HugeiconsIcon } from '@hugeicons/react';
import { Cancel01Icon } from '@hugeicons/core-free-icons';
import { useQuery } from '@tanstack/react-query';
import { q, fmt, entityPath } from '../lib/api';
import { cn } from '../lib/cn';

export const Icon = ({ i, size = 18, ...p }) => <HugeiconsIcon icon={i} size={size} strokeWidth={1.6} aria-hidden="true" {...p} />;
export const Skeleton = ({ className }) => <div className={cn('skeleton', className)} aria-hidden="true" />;
export const Card = ({ className, ...p }) => <div className={cn('rounded-xl border border-line bg-surface', className)} {...p} />;

export function Stagger({ children, className }) {
  const reduce = useReducedMotion();
  return <motion.div className={className} initial="h" animate="s" variants={{ s: { transition: { staggerChildren: reduce ? 0 : 0.05 } } }}>{children}</motion.div>;
}
export const Rise = ({ children, className }) => {
  const reduce = useReducedMotion();
  return <motion.div className={className} variants={{ h: { opacity: 0, y: reduce ? 0 : 10 }, s: { opacity: 1, y: 0 } }}>{children}</motion.div>;
};

export const ConfidenceBadge = ({ c, v }) => <span title={{ A: 'Official published statistic', B: 'Derived from official data', C: 'Modelled estimate or proxy', D: 'Unavailable' }[c]} className={cn('rounded border px-1.5 py-px text-[10px] font-semibold', v === 'verified' ? 'border-emerald-600/40 text-emerald-600' : 'border-amber-600/50 text-amber-600')}>{c}{v !== 'verified' ? ` · ${v}` : ''}</span>;

/** Right-hand drawer on desktop, bottom sheet on mobile. Non-modal on desktop so the map stays interactive. */
export function Drawer({ open, onClose, title, children }) {
  const reduce = useReducedMotion(); const desktop = typeof matchMedia !== 'undefined' && matchMedia('(min-width:1024px)').matches;
  const from = reduce ? { opacity: 0 } : desktop ? { x: 400, opacity: 0 } : { y: '100%' };
  return (
    <AnimatePresence>
      {open && (
        <motion.aside key="drawer" role="complementary" aria-label={title} initial={from} animate={{ x: 0, y: 0, opacity: 1 }} exit={from} transition={{ type: 'spring', damping: 32, stiffness: 320 }}
          onKeyDown={(e) => e.key === 'Escape' && onClose()}
          className="absolute z-20 flex flex-col border-line bg-surface shadow-2xl max-lg:inset-x-0 max-lg:bottom-0 max-lg:max-h-[46%] max-lg:rounded-t-2xl max-lg:border-t lg:inset-y-0 lg:right-0 lg:w-[430px] lg:border-l">
          <div className="mx-auto mt-2 h-1 w-10 rounded bg-line lg:hidden" />
          <div className="flex items-center justify-between border-b border-line px-4 py-3"><h2 className="font-serif text-lg font-semibold">{title}</h2><button onClick={onClose} aria-label="Close panel" className="rounded p-1 text-mute hover:text-ink"><Icon i={Cancel01Icon} /></button></div>
          <div className="min-h-0 flex-1 overflow-y-auto p-4">{children}</div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}

export function EntityDetail({ id, indicator }) {
  const { data, isPending, error } = useQuery(q.entity(id));
  if (isPending) return <div className="space-y-3"><Skeleton className="h-6 w-2/3" /><Skeleton className="h-24" /><Skeleton className="h-24" /></div>;
  if (error) return <p className="text-mute">Could not load this entity.</p>;
  const { entity: e, parent, statistics, children, siblings } = data;
  const active = statistics.find((s) => s.indicator.id === indicator);
  return (
    <div className="space-y-5 text-sm">
      <div><h3 className="font-serif text-xl font-semibold">{e.name}</h3></div>
      <div className="text-mute"><span className="capitalize">{e.type}</span>{parent && <> in <Link {...entityPath(parent)} className="text-accent underline">{parent.name}</Link></>}{e.sample && <span className="ml-2 rounded bg-surface2 px-1.5 py-0.5 text-[10px] uppercase">dev sample</span>}</div>
      {active && <Card className="p-3"><div className="text-xs text-mute">{active.indicator.label} · {active.indicator.scope} scope</div>
        {active.best ? <><div className="font-serif text-2xl font-semibold">{fmt(active.best.value, active.indicator)} <span className="text-sm font-normal text-mute">{active.best.unit}</span></div><div className="mt-1 flex items-center gap-2 text-xs text-mute">{active.best.referenceYear} · {active.best.sourceUrl?.startsWith('http') ? <a href={active.best.sourceUrl} target="_blank" rel="noreferrer" className="text-accent underline">{active.best.publisher.split(',')[0]}</a> : active.best.publisher.split(',')[0]} <ConfidenceBadge c={active.best.confidence} v={active.best.verification} /></div></>
          : <div className="text-mute">No {e.type}-level data collected. Not estimated.</div>}</Card>}
      <section><h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-mute">All indicators</h3>
        <dl className="divide-y divide-line rounded-lg border border-line">{statistics.map((s) => <div key={s.indicator.id} className="flex justify-between px-3 py-1.5"><dt className="text-mute">{s.indicator.label}</dt><dd className="font-medium">{s.best ? fmt(s.best.value, s.indicator) : '—'}</dd></div>)}</dl></section>
      {['city', 'district'].map((t) => { const list = children.filter((c) => c.type === t); return list.length > 0 && <section key={t}><h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-mute">{t === 'city' ? 'Cities' : 'Districts'}</h3><div className="flex flex-wrap gap-1.5">{list.slice(0, 24).map((c) => <Link key={c.id} {...entityPath(c)} className="rounded-full border border-line px-2.5 py-0.5 hover:border-accent">{c.name}</Link>)}</div></section>; })}
      {siblings.length > 0 && <section><h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-mute">Related</h3><div className="flex flex-wrap gap-1.5">{siblings.map((c) => <Link key={c.id} {...entityPath(c)} className="rounded-full border border-line px-2.5 py-0.5 hover:border-accent">{c.name}</Link>)}</div></section>}
      {data.intro && <p className="leading-relaxed text-ink">{data.intro}{data.wikipediaUrl && <> <a href={data.wikipediaUrl} target="_blank" rel="noreferrer" className="text-accent underline">Wikipedia</a> <span className="text-xs text-mute">(CC BY-SA 4.0)</span></>}</p>}
      <section><h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-mute">Details by category</h3>
        <div className="space-y-1.5">{data.categories.map((c) => { const n = c.stats.length + c.wikipedia.length + (c.authored ? 1 : 0); return (
          <details key={c.id} className="group rounded-xl border border-line bg-surface2/40 open:bg-surface2/70"><summary className="flex cursor-pointer select-none items-center justify-between px-3 py-2 font-medium"><span>{c.name}</span><span className={cn('text-xs', n ? 'text-accent' : 'text-mute')}>{n ? `${n} item${n > 1 ? 's' : ''}` : 'not collected'}</span></summary>
            <div className="space-y-2 border-t border-line px-3 py-2 text-[13px]">
              {c.stats.map((s) => <div key={s.indicator.id} className="flex items-center justify-between gap-2"><span className="text-mute">{s.indicator.label}</span><span className="text-right font-medium">{fmt(s.best.value, s.indicator)} {s.indicator.unit.startsWith('USD') ? 'bn' : ''} <ConfidenceBadge c={s.best.confidence} v={s.best.verification} />{s.best.sourceUrl?.startsWith('http') && <a href={s.best.sourceUrl} target="_blank" rel="noreferrer" className="ml-1 text-xs font-normal text-accent underline">source</a>}</span></div>)}
              {c.wikipedia.length > 0 && <div><div className="mb-0.5 text-[11px] font-semibold uppercase text-mute">From Wikipedia (auto-sorted)</div><ul className="list-disc space-y-1 pl-4">{c.wikipedia.map((x, i) => <li key={i}>{x}</li>)}</ul></div>}
              {c.authored && <div><div className="mb-0.5 text-[11px] font-semibold uppercase text-mute">AI-authored draft · unsourced</div><p>{c.authored}</p></div>}
              {n === 0 && <p className="text-mute">Nothing collected for this category yet. Not estimated.</p>}
            </div></details>); })}</div></section>
      <Link {...entityPath(e)} className="inline-block rounded-lg bg-accent px-3 py-1.5 font-medium text-bg">Open full page →</Link>
    </div>
  );
}
