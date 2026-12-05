import './styles.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider, createRouter, createRootRoute, createRoute } from '@tanstack/react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from 'next-themes';
import { z } from 'zod';
import { Shell } from './components/Shell';
import * as P from './pages/Pages';

const search = z.object({ indicator: z.string().optional().catch(undefined), state: z.string().optional().catch(undefined), city: z.string().optional().catch(undefined), level: z.enum(['state','city']).optional().catch(undefined), ids: z.string().optional().catch(undefined) });
const root = createRootRoute({ component: Shell, validateSearch: (s) => search.parse(s), notFoundComponent: () => <div className="p-10">Page not found.</div> });
const r = (path, component) => createRoute({ getParentRoute: () => root, path, component });
const routeTree = root.addChildren([r('/', P.Home), r('/explore', P.Explore), r('/india', P.India), r('/states', P.States), r('/states/$state', P.StatePage), r('/districts/$district', P.DistrictPage), r('/cities/$city', P.CityPage), r('/rankings', P.Rankings), r('/compare', P.Compare), r('/datasets', P.Datasets), r('/sources', P.Sources), r('/categories/$category', P.Category)]);
const router = createRouter({ routeTree, defaultPreload: 'intent', scrollRestoration: true });
const client = new QueryClient({ defaultOptions: { queries: { staleTime: 60_000, refetchOnWindowFocus: false } } });

createRoot(document.getElementById('root')).render(
  <StrictMode><ThemeProvider attribute="class" defaultTheme="system" enableSystem><QueryClientProvider client={client}><RouterProvider router={router} /></QueryClientProvider></ThemeProvider></StrictMode>,
);
