import { useEffect, useRef } from 'react';
import { useTheme } from 'next-themes';

/** ECharts, loaded on demand. `option` updates animate (ECharts' built-in transitions). */
export default function EChart({ option, className = 'h-72 w-full' }) {
  const el = useRef(null), chart = useRef(null); const { resolvedTheme } = useTheme();
  useEffect(() => {
    let dead = false, ro;
    import('echarts').then((echarts) => {
      if (dead) return; chart.current?.dispose(); chart.current = echarts.init(el.current, resolvedTheme === 'dark' ? 'dark' : undefined, { renderer: 'canvas' });
      chart.current.setOption({ backgroundColor: 'transparent', animationDuration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 500, ...option });
      ro = new ResizeObserver(() => chart.current?.resize()); ro.observe(el.current);
    });
    return () => { dead = true; ro?.disconnect(); chart.current?.dispose(); chart.current = null; };
  }, [resolvedTheme]);
  useEffect(() => { chart.current?.setOption({ backgroundColor: 'transparent', ...option }, true); }, [option]);
  return <div ref={el} className={className} />;
}
