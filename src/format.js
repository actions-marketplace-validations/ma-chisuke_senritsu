export function duration(ms) {
  const s = Math.round(ms / 1000);
  if (s === 0) return "<1s";
  if (s < 60) return `${s}s`;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m ${s % 60}s`;
}

export function bytes(v) {
  if (v < 1e6) return `${Math.round(v / 1e3)} KB`;
  if (v < 1e9) return `${v < 1e7 ? (v / 1e6).toFixed(1) : Math.round(v / 1e6)} MB`;
  return `${(v / 1e9).toFixed(1)} GB`;
}

export const percent = (v) => `${Math.round(v)}%`;

export const escapeHtml = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
