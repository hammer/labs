// DOM-aware positioning helpers for filter panels.
// Implements the "anchor below trigger, auto-flip on overflow" behavior.

const MARGIN = 8;

export function placePanel(panel: HTMLElement): void {
  // Reset to default placement.
  panel.classList.remove('flip-x', 'flip-y');
  panel.style.removeProperty('--panel-space');
  if (!panel.isConnected) return;
  // Force layout before measuring.
  const r = panel.getBoundingClientRect();
  if (r.width === 0 || r.height === 0) return;  // not yet visible
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  if (r.right > vw - MARGIN) panel.classList.add('flip-x');
  // On shorter screens the whole list may fit on neither side (e.g.
  // with the historical score notice above the table). Pick the roomier
  // side and constrain the scrollable list. Use the wrapper's coordinates
  // to avoid measuring the panel mid-animation.
  const wrap = panel.parentElement!.getBoundingClientRect();
  const gap = panel.offsetTop - wrap.height;
  const below = vh - MARGIN - wrap.bottom - gap;
  const above = wrap.top - MARGIN - gap;
  const flip = r.height > below && above > below;
  panel.classList.toggle('flip-y', flip);
  panel.style.setProperty('--panel-space', Math.floor(flip ? above : below) + 'px');
}

export function isMobile(): boolean {
  return window.matchMedia('(max-width: 600px)').matches;
}
