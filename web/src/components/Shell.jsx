import { useEffect, useState } from 'react';
import { Link, Outlet, useNavigate, useRouterState } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { useTheme } from 'next-themes';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import * as Dialog from '@radix-ui/react-dialog';
import { Search01Icon, Sun01Icon, Moon02Icon, Menu01Icon, Home01Icon, Globe02Icon, Location01Icon, ChartBarLineIcon, GitCompareIcon, DatabaseIcon, BookOpen01Icon, Layers01Icon, Cancel01Icon, SidebarLeftIcon } from '@hugeicons/core-free-icons';
import { Icon, Skeleton } from './ui';
import { q } from '../lib/api';
import { cn } from '../lib/cn';

const NAV = [['/', 'Home', Home01Icon], ['/explore', 'Explore map', Globe02Icon], ['/india', 'India', BookOpen01Icon], ['/states', 'States', Location01Icon], ['/rankings', 'Rankings', ChartBarLineIcon], ['/compare', 'Compare', GitCompareIcon], ['/datasets', 'Datasets', DatabaseIcon], ['/sources', 'Sources', Layers01Icon]];

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme(); const [m, setM] = useState(false); useEffect(() => setM(true), []);
  const toggle = () => { document.documentElement.classList.add('theme-anim'); setTheme(resolvedTheme === 'dark' ? 'light' : 'dark'); setTimeout(() => document.documentElement.classList.remove('theme-anim'), 400); };
  const dark = m && resolvedTheme === 'dark';
  return <button onClick={toggle} aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'} title={dark ? 'Switch to light theme' : 'Switch to dark theme'} className="flex items-center gap-2 rounded-xl border border-line bg-surface px-3 py-2 text-sm font-medium text-ink hover:border-accent"><Icon i={dark ? Sun01Icon : Moon02Icon} /><span className="hidden sm:inline">{dark ? 'Light' : 'Dark'}</span></button>;
}

const KIND = { city: 'Cities', state: 'States & UTs', district: 'Districts', statistic: 'Statistics', category: 'Categories', article: 'Articles' };
export function SearchDialog({ open, onOpenChange }) {
  const [text, setText] = useState(''); const [debounced, setD] = useState(''); const nav = useNavigate();
  useEffect(() => { const t = setTimeout(() => setD(text.trim()), 120); return () => clearTimeout(t); }, [text]);
  const { data, isFetching } = useQuery(q.search(debounced));
  const go = (r) => { onOpenChange(false); setText(''); nav({ href: r.path }); };
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm" />
        <Dialog.Content aria-describedby={undefined} className="fixed left-1/2 top-[12%] z-50 w-[min(92vw,620px)] -translate-x-1/2 overflow-hidden rounded-2xl border border-line bg-surface shadow-2xl">
          <Dialog.Title className="sr-only">Search Bharat Atlas</Dialog.Title>
          <div className="flex items-center gap-3 border-b border-line px-4"><Icon i={Search01Icon} className="text-mute" /><input autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder="Search cities, states, statistics… (try “Orissa”)" className="h-12 flex-1 bg-transparent outline-none placeholder:text-mute" aria-label="Search" /></div>
          <div className="max-h-[55vh] overflow-y-auto p-2">
            {!debounced && <p className="p-4 text-sm text-mute">Search across states, districts, cities, indicators, categories and articles. Aliases like Orissa → Odisha are supported.</p>}
            {debounced && isFetching && !data && <div className="space-y-2 p-2"><Skeleton className="h-8" /><Skeleton className="h-8" /></div>}
            {data && Object.keys(data.groups).length === 0 && <p className="p-4 text-sm text-mute">No results for “{debounced}”.</p>}
            {data && Object.entries(data.groups).map(([k, items]) => (
              <div key={k} className="mb-2"><div className="px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-mute">{KIND[k] ?? k}</div>
                {items.map((r, i) => <motion.button key={r.kind + r.id} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.02 }} onClick={() => go(r)} className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left hover:bg-surface2"><span>{r.label}</span><span className="text-xs text-mute">{r.context}</span></motion.button>)}</div>))}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function Shell() {
  const [nav, setNav] = useState(false), [search, setSearch] = useState(false); const reduce = useReducedMotion();
  const path = useRouterState({ select: (s) => s.location.pathname });
  useEffect(() => { const h = (e) => { if ((e.metaKey || e.ctrlKey) && e.key === 'k') { e.preventDefault(); setSearch(true); } if (e.key === '/' && !/input|textarea/i.test(e.target.tagName)) { e.preventDefault(); setSearch(true); } }; addEventListener('keydown', h); return () => removeEventListener('keydown', h); }, []);
  useEffect(() => setNav(false), [path]);
  const meta = useQuery(q.meta());
  const [collapsed, setCollapsed] = useState(() => { try { return localStorage.getItem('atlas-sidebar') === 'collapsed'; } catch { return false; } });
  const toggleSide = () => setCollapsed((c) => { const n = !c; try { localStorage.setItem('atlas-sidebar', n ? 'collapsed' : 'open'); } catch {} return n; });
  const links = (rail) => (
    <nav aria-label="Primary" className={cn('flex flex-col gap-0.5', rail ? 'items-center p-2' : 'p-3')}>
      {NAV.map(([to, label, ic]) => { const active = to === '/' ? path === '/' : path.startsWith(to); return <Link key={to} to={to} title={label} aria-label={label} className={cn('flex items-center gap-3 rounded-xl text-sm transition-colors', rail ? 'p-2.5' : 'px-3 py-2', active ? 'bg-surface2 font-medium text-ink' : 'text-mute hover:bg-surface2 hover:text-ink')}><Icon i={ic} />{!rail && label}</Link>; })}
      {!rail && <><div className="mt-4 px-3 text-[11px] font-semibold uppercase tracking-wide text-mute">Categories</div>
      {meta.data?.categories.map((c) => <Link key={c.id} to="/categories/$category" params={{ category: c.id }} className="truncate rounded-xl px-3 py-1.5 text-[13px] text-mute hover:bg-surface2 hover:text-ink">{c.name}</Link>)}</>}
    </nav>
  );
  return (
    <div className="flex min-h-dvh">
      <aside className={cn('sticky top-0 hidden h-dvh shrink-0 p-3 transition-[width] duration-200 lg:block', collapsed ? 'w-[76px]' : 'w-64')}>
        <div className="flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-surface">
          <div className={cn('flex items-center py-4', collapsed ? 'justify-center' : 'justify-between px-5')}>
            {!collapsed && <Link to="/" className="font-serif text-xl font-semibold">Bharat <span className="text-accent">Atlas</span></Link>}
            <button onClick={toggleSide} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} aria-expanded={!collapsed} title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} className="rounded-lg border border-line p-1.5 text-mute hover:text-ink"><Icon i={SidebarLeftIcon} size={18} /></button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">{links(collapsed)}</div>
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 m-3 mb-0 flex h-14 items-center gap-3 rounded-2xl border border-line bg-surface/90 px-4 backdrop-blur">
          <button className="rounded-lg border border-line p-2 text-mute lg:hidden" onClick={() => setNav(true)} aria-label="Open navigation"><Icon i={Menu01Icon} /></button>
          <Link to="/" className="whitespace-nowrap font-serif text-lg font-semibold lg:hidden">Bharat <span className="text-accent">Atlas</span></Link>
          <button onClick={() => setSearch(true)} className="ml-auto flex h-9 w-full max-w-md items-center gap-2 rounded-lg border border-line bg-surface px-3 text-sm text-mute hover:border-accent lg:ml-0"><Icon i={Search01Icon} size={16} /><span className="flex-1 text-left">Search India…</span><kbd className="hidden rounded border border-line px-1.5 text-[10px] sm:block">/</kbd></button>
          <div className="ml-auto hidden lg:block" /><ThemeToggle />
        </header>
        <AnimatePresence mode="wait" initial={false}>
          <motion.main key={path} initial={{ opacity: 0, y: reduce ? 0 : 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} className="min-w-0 flex-1"><Outlet /></motion.main>
        </AnimatePresence>
        <footer className="border-t border-line px-6 py-4 text-xs text-mute">{meta.data?.sample && <span className="mr-2 rounded bg-surface2 px-2 py-0.5">Development sample data in use</span>}Missing data is shown as missing. Boundaries are simplified and not authoritative.</footer>
      </div>
      <AnimatePresence>{nav && <>
        <motion.div key="o" className="fixed inset-0 z-40 bg-black/50 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setNav(false)} />
        <motion.aside key="s" className="fixed inset-y-3 left-3 z-50 w-64 overflow-y-auto rounded-2xl border border-line bg-surface lg:hidden" initial={{ x: -280 }} animate={{ x: 0 }} exit={{ x: -280 }} transition={{ type: 'spring', damping: 30, stiffness: 300 }}>
          <div className="flex items-center justify-between px-6 py-4"><span className="font-serif text-xl font-semibold">Bharat <span className="text-accent">Atlas</span></span><button onClick={() => setNav(false)} aria-label="Close navigation"><Icon i={Cancel01Icon} /></button></div>{links(false)}</motion.aside></>}</AnimatePresence>
      <SearchDialog open={search} onOpenChange={setSearch} />
    </div>
  );
}
