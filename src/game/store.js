// Settings, best times and ghosts, kept in the browser.
const KEY = 'tnfs.';
const mem = {};
export const load = (k, d) => { try { const v = localStorage.getItem(KEY + k); return v === null ? (mem[k] ?? d) : JSON.parse(v); } catch { return mem[k] ?? d; } };
export const save = (k, v) => { mem[k] = v; try { localStorage.setItem(KEY + k, JSON.stringify(v)); } catch { /* storage full or blocked: keep it for this session */ } };
