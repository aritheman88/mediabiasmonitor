// Minimal page runtime: loads JSON datasets, computes derived tables, and (re)draws registered elements.
// API used by the study pages: dash.calc(name, {inputs, fn}), dash.data(name) -> {status, data},
// dash.draw(id, fn) registers a drawer for [data-draw=id] elements; dash.draw(id) redraws them.
window.dash = (() => {
  const files = {}, calcs = {}, cache = {}, drawers = new Map();
  let ready = false;
  const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  const api = {
    get colors() { return ['--series-g', '--series-r', '--series-grp', '--series-st'].map(css); },
    calc(name, spec) { calcs[name] = spec; },
    data(name) {
      if (files[name]) return files[name];
      const c = calcs[name];
      if (!c) return { status: 'error', data: [] };
      if (cache[name]) return cache[name];
      const ins = c.inputs.map((n) => api.data(n));
      if (ins.some((s) => s.status === 'error')) return { status: 'error', data: [] };
      if (ins.some((s) => s.status !== 'ok')) return { status: 'loading', data: [] };
      return (cache[name] = { status: 'ok', data: c.fn(...ins.map((s) => s.data)) });
    },
    draw(id, fn) {
      if (fn) drawers.set(id, fn);
      if (!ready) return;
      const f = drawers.get(id);
      if (f) document.querySelectorAll(`[data-draw="${id}"]`).forEach((el) => f(el));
    },
    async start(base, names) {
      names.forEach((n) => (files[n] = { status: 'loading', data: [] }));
      await Promise.all(names.map(async (n) => {
        try {
          const r = await fetch(`${base}/${n}.json`);
          if (!r.ok) throw new Error(r.status);
          files[n] = { status: 'ok', data: (await r.json()).rows };
        } catch (e) { files[n] = { status: 'error', data: [] }; }
      }));
      ready = true;
      drawers.forEach((_, id) => api.draw(id));
      let w = window.innerWidth, t;
      window.addEventListener('resize', () => {
        clearTimeout(t);
        t = setTimeout(() => { if (window.innerWidth !== w) { w = window.innerWidth; drawers.forEach((_, id) => api.draw(id)); } }, 150);
      });
      matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => drawers.forEach((_, id) => api.draw(id)));
    },
  };
  return api;
})();
