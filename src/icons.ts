const svg = (body: string, size = 20) => `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

export const ICON = {
  build: svg('<path d="M10 2.8 16.4 6.4v7.2L10 17.2 3.6 13.6V6.4Z"/><path d="M3.6 6.4 10 10l6.4-3.6M10 10v7.2"/>'),
  mine: svg('<path d="M4 6.5 10 3l6 3.5v7L10 17l-6-3.5Z" stroke-dasharray="2.2 2"/><path d="M7.5 10h5"/>'),
  fill: svg('<rect x="3.5" y="3.5" width="13" height="13" rx="1.5"/><path d="M3.5 8.5h13M3.5 12.5h13M8.5 3.5v13M12.5 3.5v13" opacity=".55"/>'),
  pick: svg('<path d="m13.2 3.6 3.2 3.2-2 2-3.2-3.2Z"/><path d="M11.6 5.2 4.4 12.4 3.6 16.4l4-.8 7.2-7.2"/>'),
  chest: svg('<rect x="3" y="7.5" width="14" height="9" rx="1.2"/><path d="M3 10.5h14M4.5 7.5c0-2.4 2.3-4 5.5-4s5.5 1.6 5.5 4"/><rect x="8.6" y="9.2" width="2.8" height="3" rx=".6"/>'),
  mob: svg('<rect x="4" y="4" width="12" height="12" rx="1.5"/><path d="M7 8.2h1.4M11.6 8.2H13M7.4 12.4h5.2v1.6H7.4Z"/>'),
  play: svg('<path d="M6.5 4.2v11.6L15.8 10Z" fill="currentColor" stroke="none"/>', 14),
  undo: svg('<path d="M7.5 5 4 8.5 7.5 12"/><path d="M4 8.5h8a4 4 0 0 1 0 8h-2"/>', 16),
  redo: svg('<path d="M12.5 5 16 8.5 12.5 12"/><path d="M16 8.5H8a4 4 0 0 0 0 8h2"/>', 16),
  close: svg('<path d="m5.5 5.5 9 9M14.5 5.5l-9 9"/>', 14),
  open: svg('<path d="M3 6.5V15a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 17 15V8.5A1.5 1.5 0 0 0 15.5 7H10L8.3 4.5H4.5A1.5 1.5 0 0 0 3 6Z"/>', 16),
  save: svg('<path d="M10 3.5v9M6.5 9 10 12.5 13.5 9"/><path d="M4 14.5v1A1.5 1.5 0 0 0 5.5 17h9a1.5 1.5 0 0 0 1.5-1.5v-1"/>', 16),
  plus: svg('<path d="M10 4.5v11M4.5 10h11"/>', 16),
  fly: svg('<path d="M3 11.5 17 5l-4.5 12-2.2-4.8Z"/><path d="m10.3 12.2 6.7-7.2"/>', 16),
  full: svg('<path d="M3.5 7.5v-4h4M16.5 7.5v-4h-4M3.5 12.5v4h4M16.5 12.5v4h-4"/>', 16),
  keys: svg('<rect x="2.5" y="5" width="15" height="10" rx="1.5"/><path d="M5.5 8h1M9.5 8h1M13.5 8h1M6 12h8"/>', 16),
};

export function mark(size = 26): string {
  return `<svg width="${size}" height="${size}" viewBox="0 0 32 32" aria-hidden="true"><path d="M16 2.5 27.5 9v14L16 29.5 4.5 23V9Z" fill="var(--ink)"/><path d="M16 2.5 27.5 9 16 15.5 4.5 9Z" fill="var(--paper)" opacity=".9"/><path d="M16 15.5v14" stroke="var(--ground)" stroke-width="1.6"/><circle cx="16" cy="9" r="2.2" fill="var(--ink)"/></svg>`;
}

export const GLYPH = {
  lever: svg('<path d="M4 15.5h12"/><rect x="6" y="12.5" width="8" height="3" rx=".8"/><path d="m10 12.5 3.4-7"/><circle cx="13.6" cy="5" r="1.6"/>', 16),
  skull: svg('<path d="M5 13.5V9a5 5 0 0 1 10 0v4.5l-1.6 2h-6.8Z"/><circle cx="7.9" cy="9.6" r="1.3" fill="currentColor"/><circle cx="12.1" cy="9.6" r="1.3" fill="currentColor"/><path d="M9 15.5v-1.6M11 15.5v-1.6"/>', 16),
  pickaxe: svg('<path d="M4 8.5C6.5 4.6 13.5 4.6 16 8.5"/><path d="m10 6.2-4.8 10"/>', 16),
  plate: svg('<path d="M3 14h14"/><rect x="5" y="11.2" width="10" height="2.8" rx=".6"/><path d="M10 4v4.5M8 6.5l2 2 2-2"/>', 16),
  area: svg('<rect x="3.5" y="3.5" width="13" height="13" rx="1" stroke-dasharray="2.4 2"/><circle cx="10" cy="10" r="2.2"/>', 16),
  place: svg('<path d="M10 3.5 15.5 6.6v6.2L10 15.9 4.5 12.8V6.6Z"/><path d="M10 8v4M8 10h4"/>', 16),
  remove: svg('<path d="M10 3.5 15.5 6.6v6.2L10 15.9 4.5 12.8V6.6Z" stroke-dasharray="2.2 2"/><path d="M8 10h4"/>', 16),
  arrow: svg('<path d="M4 10h11M11.5 6.5 15 10l-3.5 3.5"/>', 16),
  check: svg('<path d="m4.5 10.5 3.5 3.5 7.5-8"/>', 18),
  alert: svg('<path d="M10 3.5 17 16H3Z"/><path d="M10 8.5v3.4M10 14.2v.1"/>', 18),
  chest: svg('<rect x="3" y="7.5" width="14" height="9" rx="1.2"/><path d="M3 10.5h14M4.5 7.5c0-2.4 2.3-4 5.5-4s5.5 1.6 5.5 4"/><rect x="8.6" y="9.2" width="2.8" height="3" rx=".6"/>', 16),
  eye: svg('<path d="M2.5 10s2.8-5 7.5-5 7.5 5 7.5 5-2.8 5-7.5 5-7.5-5-7.5-5Z"/><circle cx="10" cy="10" r="2.2"/>', 18),
  sound: svg('<path d="M3.5 8h3l4-3.5v11l-4-3.5h-3Z"/><path d="M13.5 7.2a4 4 0 0 1 0 5.6M15.6 5.2a7 7 0 0 1 0 9.6"/>', 16),
  lock: svg('<rect x="4.5" y="9" width="11" height="8" rx="1.2"/><path d="M7 9V6.8a3 3 0 0 1 6 0V9"/>', 18),
};

export function mobFace(id: string, color: string, hostile: boolean, size = 28): string {
  const n = id.replace("minecraft:", "");
  const dark = "rgba(0,0,0,.55)";
  let eyes = `<rect x="7" y="11" width="4" height="3" fill="${hostile ? "#ff5a4a" : "#14110f"}"/><rect x="17" y="11" width="4" height="3" fill="${hostile ? "#ff5a4a" : "#14110f"}"/>`;
  let extra = "";
  if (n === "creeper") { eyes = `<rect x="7" y="9" width="5" height="5" fill="#0d1a0b"/><rect x="16" y="9" width="5" height="5" fill="#0d1a0b"/>`; extra = `<path d="M12 14h4v3h2v5h-2v-2h-4v2h-2v-5h2Z" fill="#0d1a0b"/>`; }
  else if (n === "spider" || n === "cave_spider") { eyes = `<rect x="6" y="10" width="3" height="3" fill="#ff3b30"/><rect x="11" y="10" width="2" height="2" fill="#ff3b30"/><rect x="15" y="10" width="2" height="2" fill="#ff3b30"/><rect x="19" y="10" width="3" height="3" fill="#ff3b30"/>`; }
  else if (n === "skeleton" || n === "stray") { extra = `<rect x="9" y="17" width="10" height="2" fill="${dark}"/><path d="M11 17v2M14 17v2M17 17v2" stroke="${color}" stroke-width="1"/>`; }
  else if (n === "pig") { extra = `<rect x="10" y="15" width="8" height="5" rx="1" fill="#e98585"/><rect x="12" y="17" width="1.5" height="1.5" fill="#8a3b3b"/><rect x="14.5" y="17" width="1.5" height="1.5" fill="#8a3b3b"/>`; }
  else if (n === "cow" || n === "mooshroom") { extra = `<rect x="9" y="16" width="10" height="5" rx="1" fill="#d9c7b8"/><rect x="3" y="7" width="3" height="3" fill="${dark}"/><rect x="22" y="7" width="3" height="3" fill="${dark}"/>`; }
  else if (n === "sheep") { extra = `<rect x="8" y="9" width="12" height="12" rx="2" fill="#b59b86"/>`; eyes = `<rect x="9" y="12" width="3" height="2" fill="#fff"/><rect x="16" y="12" width="3" height="2" fill="#fff"/>`; }
  else if (n === "chicken") { extra = `<rect x="11" y="15" width="6" height="3" fill="#f3b23a"/><rect x="12" y="18" width="4" height="3" fill="#d8352a"/>`; }
  else if (n === "slime") { eyes = `<rect x="7" y="9" width="4" height="4" fill="#1c3a14"/><rect x="17" y="9" width="4" height="4" fill="#1c3a14"/>`; extra = `<rect x="15" y="17" width="3" height="2" fill="#1c3a14"/>`; }
  else if (hostile) { extra = `<rect x="9" y="18" width="10" height="2" fill="${dark}"/>`; }
  return `<svg class="face" width="${size}" height="${size}" viewBox="0 0 28 28" aria-hidden="true"><rect x="1" y="1" width="26" height="26" rx="4" fill="${color}"/><rect x="1" y="20" width="26" height="7" rx="0" fill="rgba(0,0,0,.14)"/>${extra}${eyes}<rect x="1" y="1" width="26" height="26" rx="4" fill="none" stroke="rgba(0,0,0,.45)"/></svg>`;
}

export function chestArt(color: string, size = 112): string {
  return `<svg width="${size}" height="${size * 0.8}" viewBox="0 0 120 96" aria-hidden="true">
  <ellipse cx="60" cy="88" rx="44" ry="6" fill="rgba(0,0,0,.35)"/>
  <rect x="14" y="40" width="92" height="46" rx="6" fill="${color}"/>
  <rect x="14" y="40" width="92" height="46" rx="6" fill="url(#cs)"/>
  <path d="M14 46c0-22 20-34 46-34s46 12 46 34Z" fill="${color}"/>
  <path d="M14 46c0-22 20-34 46-34s46 12 46 34Z" fill="rgba(255,255,255,.14)"/>
  <rect x="14" y="44" width="92" height="7" fill="rgba(0,0,0,.28)"/>
  <rect x="50" y="42" width="20" height="24" rx="3" fill="#f6dd7a"/><rect x="57" y="51" width="6" height="8" rx="2" fill="#5a4310"/>
  <path d="M22 86V46M98 86V46" stroke="rgba(0,0,0,.22)" stroke-width="4"/>
  <defs><linearGradient id="cs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="rgba(255,255,255,0)"/><stop offset="1" stop-color="rgba(0,0,0,.28)"/></linearGradient></defs>
</svg>`;
}
