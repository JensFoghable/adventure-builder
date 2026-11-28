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
  keys: svg('<rect x="2.5" y="5" width="15" height="10" rx="1.5"/><path d="M5.5 8h1M9.5 8h1M13.5 8h1M6 12h8"/>', 16),
};

export function mark(size = 26): string {
  return `<svg width="${size}" height="${size}" viewBox="0 0 32 32" aria-hidden="true"><path d="M16 2.5 27.5 9v14L16 29.5 4.5 23V9Z" fill="var(--ink)"/><path d="M16 2.5 27.5 9 16 15.5 4.5 9Z" fill="var(--paper)" opacity=".9"/><path d="M16 15.5v14" stroke="var(--ground)" stroke-width="1.6"/><circle cx="16" cy="9" r="2.2" fill="var(--ink)"/></svg>`;
}
