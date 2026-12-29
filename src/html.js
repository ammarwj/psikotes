const PETA = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export const e = (s) => String(s).replace(/[&<>"']/g, (c) => PETA[c]);
