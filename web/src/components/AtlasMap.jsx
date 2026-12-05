import { useEffect, useRef } from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
maplibregl.setWorkerUrl(workerUrl);
import { useTheme } from 'next-themes';
import { fmt } from '../lib/api';

const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const bboxOf = (geom) => { const b = [180, 90, -180, -90]; const walk = (c) => (typeof c[0] === 'number' ? ((b[0] = Math.min(b[0], c[0])), (b[1] = Math.min(b[1], c[1])), (b[2] = Math.max(b[2], c[0])), (b[3] = Math.max(b[3], c[1]))) : c.forEach(walk)); walk(geom.coordinates); return b; };
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Real-geometry MapLibre map: state polygons (choropleth by indicator), clustered city markers, hover tooltips, click selection. */
export default function AtlasMap({ statesGeo, cities, values, indicator, ranking, selectedState, selectedCity, layers, onState, onCity, className }) {
  const el = useRef(null), map = useRef(null), popup = useRef(null), ready = useRef(false), markers = useRef([]);
  const props = useRef({}); props.current = { cities, onState, onCity, values, indicator, selectedState, selectedCity, layers, statesGeo };
  const { resolvedTheme } = useTheme();

  const paintTheme = () => {
    const m = map.current; if (!m || !ready.current) return;
    const { values: v } = props.current; const nums = Object.values(v ?? {}).filter((x) => x != null);
    const lo = css('--ramp-lo'), hi = css('--ramp-hi');
    m.setPaintProperty('bg', 'background-color', css('--map-sea'));
    m.setPaintProperty('states-line', 'line-color', css('--map-line'));
    m.setPaintProperty('states-sel', 'line-color', css('--accent'));
    m.setPaintProperty('states-hover', 'fill-color', css('--accent'));
    m.setPaintProperty('states-fill', 'fill-color', nums.length ? ['case', ['==', ['get', 'value'], null], css('--map-land'), ['interpolate', ['linear'], ['get', 'value'], Math.min(...nums), lo, Math.max(...nums) + 1e-9, hi]] : css('--map-land'));
    m.setPaintProperty('city-point', 'circle-color', css('--accent')); m.setPaintProperty('city-point', 'circle-stroke-color', css('--bg'));
    m.setPaintProperty('city-cluster', 'circle-color', css('--accent'));
  };

  useEffect(() => {
    const m = (map.current = new maplibregl.Map({ container: el.current, style: { version: 8, sources: {}, layers: [{ id: 'bg', type: 'background', paint: { 'background-color': '#000' } }] }, center: [82.5, 22.5], zoom: 3.4, minZoom: 2.5, maxZoom: 11, attributionControl: { compact: true, customAttribution: 'Boundaries: GADM (simplified)' }, dragRotate: false }));
    el.current.__map = m; m.on('error', (e) => console.warn('map error', e.error?.message ?? e));
    m.touchZoomRotate.disableRotation(); m.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-right');
    popup.current = new maplibregl.Popup({ closeButton: false, closeOnClick: false, offset: 10 });
    m.on('load', () => {
      m.addSource('states', { type: 'geojson', data: { type: 'FeatureCollection', features: [] }, promoteId: 'id' });
      m.addSource('cities', { type: 'geojson', data: { type: 'FeatureCollection', features: [] }, cluster: true, clusterRadius: 38, clusterMaxZoom: 7 });
      m.addLayer({ id: 'states-fill', type: 'fill', source: 'states', paint: { 'fill-color': '#888', 'fill-opacity': 0.95 } });
      m.addLayer({ id: 'states-hover', type: 'fill', source: 'states', paint: { 'fill-color': '#f80', 'fill-opacity': ['case', ['boolean', ['feature-state', 'hover'], false], 0.25, 0] } });
      m.addLayer({ id: 'states-line', type: 'line', source: 'states', paint: { 'line-color': '#888', 'line-width': 0.7 } });
      m.addLayer({ id: 'states-sel', type: 'line', source: 'states', filter: ['==', ['get', 'id'], ''], paint: { 'line-color': '#f80', 'line-width': 2.5 } });
      m.addLayer({ id: 'city-cluster', type: 'circle', source: 'cities', filter: ['has', 'point_count'], paint: { 'circle-color': '#f80', 'circle-opacity': 0.75, 'circle-radius': ['step', ['get', 'point_count'], 11, 5, 15, 15, 20] } });
      m.addLayer({ id: 'city-point', type: 'circle', source: 'cities', filter: ['!', ['has', 'point_count']], paint: { 'circle-color': '#f80', 'circle-radius': ['case', ['boolean', ['feature-state', 'sel'], false], 10, ['interpolate', ['linear'], ['coalesce', ['get', 'population'], 0], 0, 4, 1000000, 6, 10000000, 11]], 'circle-stroke-width': 1.5, 'circle-stroke-color': '#fff' } });
      ready.current = true; sync(); fly();
    });
    let hovered = null;
    m.on('mousemove', (e) => {
      if (!ready.current) return;
      const f = m.queryRenderedFeatures(e.point, { layers: ['city-point', 'city-cluster', 'states-fill'] })[0];
      m.getCanvas().style.cursor = f ? 'pointer' : '';
      if (hovered != null) m.setFeatureState({ source: 'states', id: hovered }, { hover: false }), (hovered = null);
      if (!f) return popup.current.remove();
      let html;
      if (f.layer.id === 'states-fill') { hovered = f.properties.id; m.setFeatureState({ source: 'states', id: hovered }, { hover: true }); const { values: v, indicator: ind } = props.current; html = `<b>${f.properties.name}</b>${ind ? `<br>${ind.label}: ${v?.[f.properties.id] != null ? fmt(v[f.properties.id], ind) : 'no data'}` : ''}`; }
      else if (f.layer.id === 'city-cluster') html = `${f.properties.point_count} cities — click to zoom`;
      else html = `<b>${f.properties.name}</b>${f.properties.sample ? '<br><i>dev sample</i>' : ''}`;
      popup.current.setLngLat(e.lngLat).setHTML(html).addTo(m);
    });
    m.on('mouseout', () => popup.current.remove());
    m.on('click', (e) => {
      const f = m.queryRenderedFeatures(e.point, { layers: ['city-point', 'city-cluster', 'states-fill'] })[0]; if (!f) return;
      if (f.layer.id === 'city-cluster') m.getSource('cities').getClusterExpansionZoom(f.properties.cluster_id).then((z) => m.easeTo({ center: f.geometry.coordinates, zoom: z + 0.5, duration: reduced() ? 0 : 600 }));
      else if (f.layer.id === 'city-point') props.current.onCity?.(f.properties.id);
      else props.current.onState?.(f.properties.id);
    });
    return () => { m.remove(); ready.current = false; };
  }, []);

  // push data/state into the map whenever inputs change
  function sync() {
    const m = map.current; if (!m || !ready.current) return;
    const { statesGeo: g, values: v, layers: L, selectedState: s, selectedCity: sc } = props.current;
    if (g) m.getSource('states').setData({ ...g, features: g.features.map((f) => ({ ...f, properties: { ...f.properties, value: v?.[f.id] ?? null } })) });
    if (cities) m.getSource('cities').setData(cities);
    const vis = (id, on) => m.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none');
    vis('states-fill', L.states); vis('states-line', L.states); vis('states-sel', L.states); vis('states-hover', L.states); vis('city-cluster', L.cities); vis('city-point', L.cities);
    m.setFilter('states-sel', ['==', ['get', 'id'], s ?? '']);
    paintTheme();
    markers.current.forEach((x) => x.remove()); markers.current = [];
    if (L.ranks && ranking?.length && g) for (const r of ranking.slice(0, 10)) { const f = g.features.find((x) => x.id === r.entityId); if (!f) continue; const b = bboxOf(f.geometry); const d = document.createElement('div'); d.textContent = '#' + r.rank; d.style.cssText = `font:600 11px Inter,sans-serif;padding:1px 5px;border-radius:9px;background:${css('--surface')};color:${css('--ink')};border:1px solid ${css('--line')};pointer-events:none`; markers.current.push(new maplibregl.Marker({ element: d }).setLngLat([(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]).addTo(m)); }
  }
  useEffect(sync, [statesGeo, cities, values, indicator, ranking, layers, selectedState, resolvedTheme]);

  // smooth camera
  function fly() {
    const m = map.current; if (!m || !ready.current) return; const { selectedState, statesGeo, selectedCity, cities: cs } = props.current; const dur = reduced() ? 0 : 900;
    if (selectedCity && cs) { const f = cs.features.find((x) => x.id === selectedCity); if (f) return m.easeTo({ center: f.geometry.coordinates, zoom: Math.max(m.getZoom(), 7.5), duration: dur }); }
    if (selectedState && statesGeo) { const f = statesGeo.features.find((x) => x.id === selectedState); if (f) { const b = bboxOf(f.geometry); m.fitBounds([[b[0], b[1]], [b[2], b[3]]], { padding: 60, duration: dur, maxZoom: 7 }); } }
    else m.easeTo({ center: [82.5, 22.5], zoom: 3.4, duration: dur });
  }
  useEffect(fly, [selectedState, selectedCity, statesGeo, cities]);

  return <div className={className}><div ref={el} style={{ position: 'absolute', inset: 0 }} role="application" aria-label="Interactive map of India" /></div>;
}
