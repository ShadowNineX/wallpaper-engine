import type { Command, DockPlacement } from './bridge/protocol';
import { createPinia, disposePinia, getActivePinia, setActivePinia } from 'pinia';
import slidersIcon from '~icons/ph/sliders-horizontal-duotone?raw';
import { createBackend } from './bridge/backend';
import { ReadyValidator } from './bridge/connection';
import { BRIDGE_SOURCE, BRIDGE_VERSION } from './bridge/protocol';
import { releaseDevFiles } from './dev-files';
import { installPreviewEffects } from './preview';

const RUNTIME_KEY = Symbol.for('wallpaper-engine.devtools.runtime');
type RuntimeWindow = Window & { [RUNTIME_KEY]?: { host: HTMLElement; dispose: () => void } };
const RESIZE_DELTAS: Record<string, readonly [number, number]> = {
  ArrowLeft: [-20, 0],
  ArrowRight: [20, 0],
  ArrowUp: [0, -20],
  ArrowDown: [0, 20],
};

function readSetting(key: string): string | null {
  try {
    return sessionStorage.getItem(key);
  }
  catch {
    return null;
  }
}
function writeSetting(key: string, value: string): void {
  try {
    sessionStorage.setItem(key, value);
  }
  catch { /* Restricted storage must not prevent local tooling. */ }
}
interface Point { left: number; top: number }

function resolveFrontendUrl(): URL {
  const url = new URL(window.__WE_DEVTOOLS_FRONTEND_URL__ ?? '/__wallpaper-engine-devtools__/', window.location.origin);
  if ((url.protocol !== 'http:' && url.protocol !== 'https:')
    || url.origin !== window.location.origin || url.username || url.password) {
    throw new TypeError('Devtools frontend must use a same-origin HTTP(S) URL without credentials.');
  }
  return url;
}

function panelOrigin(from: DOMRect, to: DOMRect): Keyframe {
  const scaleX = Math.max(1, from.width) / Math.max(1, to.width);
  const scaleY = Math.max(1, from.height) / Math.max(1, to.height);
  const radius = Math.max(1, Math.min(from.width, from.height)) / 2;
  return {
    transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${scaleX}, ${scaleY})`,
    // Compensate each axis so the scaled surface keeps the island's pill shape.
    borderRadius: `${radius / scaleX}px / ${radius / scaleY}px`,
    opacity: 0,
  };
}

function resizeHandleStyle(placement: DockPlacement): Partial<CSSStyleDeclaration> {
  switch (placement) {
    case 'floating':
      return { left: 'auto', top: 'auto', right: '0', bottom: '0', width: '14px', height: '14px', cursor: 'nwse-resize' };
    case 'right':
      return { left: '0', top: '0', right: 'auto', bottom: '0', width: '6px', height: '100%', cursor: 'col-resize' };
    case 'bottom':
      return { left: '0', top: '0', right: '0', bottom: 'auto', width: '100%', height: '6px', cursor: 'row-resize' };
  }
}
function readPoint(key: string): Point | undefined {
  try {
    const value: unknown = JSON.parse(readSetting(key) ?? 'null');
    if (typeof value === 'object' && value !== null
      && 'left' in value && 'top' in value
      && typeof value.left === 'number' && Number.isFinite(value.left)
      && typeof value.top === 'number' && Number.isFinite(value.top)) {
      return { left: value.left, top: value.top };
    }
  }
  catch { /* An old preference must not prevent local tooling. */ }
  return undefined;
}

/** Install the simulator before wallpaper modules register their listeners. */
export function startRuntime(): () => void {
  const target = window as RuntimeWindow;
  if (target[RUNTIME_KEY]?.host.isConnected)
    return target[RUNTIME_KEY]!.dispose;
  const url = resolveFrontendUrl();
  target[RUNTIME_KEY]?.dispose();
  const previousPinia = getActivePinia();
  const pinia = createPinia();
  const host = document.createElement('wallpaper-engine-devtools');
  host.id = 'we-devtools-root';
  for (const [property, value] of Object.entries({ 'all': 'initial', 'position': 'fixed', 'inset': '0', 'pointer-events': 'none', 'z-index': '2147483647' }))
    host.style.setProperty(property, value, 'important');
  const shadow = host.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  style.textContent = `
    :host { color-scheme: dark; }
    .pane { position:fixed; z-index:1; display:flex; overflow:hidden; transform-origin:0 0; pointer-events:auto; background:#181c22; border-radius:12px; box-shadow:0 12px 36px #03071266; }
    iframe { display:block; width:100%; height:100%; border:0; }
    button { cursor:pointer; border:0; }
    button:focus-visible { outline:2px solid #93c5fd; outline-offset:-2px; }
    .launcher {
      position:fixed; right:16px; bottom:16px; display:flex; align-items:center;
      gap:8px; min-height:36px; padding:0 14px 0 11px; border-radius:999px;
      font:600 12px/1.25 system-ui,sans-serif; color:#f1f5fb;
      background:#101725ed; backdrop-filter:blur(14px);
      box-shadow:inset 0 0 0 1px #dbeafe26, 0 3px 12px #02061747;
      pointer-events:auto; user-select:none; touch-action:none;
    }
    .launcher svg { display:block; width:17px; height:17px; color:#93c5fd; }
    .launcher:hover { background:#1b2b42; }
    .launcher:active { background:#213756; }
    .launcher[data-dragging=true] { cursor:grabbing; }
    @media (pointer:coarse) { .launcher { min-height:44px; } }
    @media (prefers-reduced-motion:no-preference) { .launcher { transition:background-color 130ms ease; } }
    @media (forced-colors:active) { .launcher { border:1px solid ButtonText; } }
    .resize { position:absolute; z-index:1; padding:0; border:0; background:transparent; touch-action:none; }
    .resize:hover,.resize:focus-visible { background:#6c92f655; }
  `;
  shadow.appendChild(style);
  const pane = document.createElement('section');
  pane.className = 'pane';
  pane.setAttribute('aria-label', 'Wallpaper devtools dock');
  pane.style.transformOrigin = '0 0';
  pane.style.overflow = 'hidden';
  const frame = document.createElement('iframe');
  frame.title = 'Wallpaper Engine Devtools';
  const token = crypto.randomUUID();
  url.hash = new URLSearchParams({ session: token }).toString();
  frame.src = url.href;
  const resize = document.createElement('button');
  resize.className = 'resize';
  resize.type = 'button';
  resize.setAttribute('aria-label', 'Resize devtools dock');
  pane.append(resize, frame);
  const launcher = document.createElement('button');
  launcher.className = 'launcher';
  launcher.type = 'button';
  launcher.innerHTML = `<span aria-hidden="true">${slidersIcon}</span><span>WE Devtools</span>`;
  launcher.setAttribute('aria-label', 'Open devtools');
  shadow.append(pane, launcher);
  const storageKey = `we-devtools:${window.location.pathname}`;
  const savedPlacement = readSetting(`${storageKey}:placement`);
  let placement: DockPlacement = savedPlacement === 'bottom' || savedPlacement === 'floating' ? savedPlacement : 'right';
  let popupToken = readSetting(`${storageKey}:popup`);
  let popup: Window | undefined;
  let detached = false;
  let closed = readSetting(`${storageKey}:open`) !== 'open';
  let panelTargetOpen = !closed;
  let disposed = false;
  const savedDimension = (name: string, minimum: number, fallback: number) => {
    const value = Number(readSetting(`${storageKey}:${name}`));
    return Number.isFinite(value) && value >= minimum ? value : fallback;
  };
  let width = savedDimension('width', 320, 440);
  let height = savedDimension('height', 240, 420);
  let floating = readPoint(`${storageKey}:floating`);
  let island = readPoint(`${storageKey}:island`);
  const sessions = new Map<Window, () => void>();
  let motionGeneration = 0;
  let paneAnimation: Animation | undefined;
  let frameAnimation: Animation | undefined;

  function closePopup(): void {
    if (popup) {
      sessions.get(popup)?.();
      sessions.delete(popup);
      popup.close();
      popup = undefined;
    }
    detached = false;
    popupToken = null;
    writeSetting(`${storageKey}:popup`, '');
  }

  function layout(): void {
    const right = placement === 'right';
    // Fit temporary viewports without overwriting the user's preferred geometry.
    const visibleWidth = Math.min(width, window.innerWidth);
    const visibleHeight = Math.min(height, window.innerHeight);
    let paneGeometry: Partial<CSSStyleDeclaration>;
    if (placement === 'floating') {
      const position = clampPoint(floating ?? { left: window.innerWidth - visibleWidth, top: 0 }, visibleWidth, visibleHeight);
      paneGeometry = { right: 'auto', bottom: 'auto', left: `${position.left}px`, top: `${position.top}px`, width: `${visibleWidth}px`, height: `${visibleHeight}px` };
    }
    else if (right) {
      paneGeometry = { right: '0', bottom: '0', left: 'auto', top: '0', width: `${visibleWidth}px`, height: '100%' };
    }
    else {
      paneGeometry = { right: '0', bottom: '0', left: '0', top: 'auto', width: '100%', height: `${visibleHeight}px` };
    }
    Object.assign(pane.style, paneGeometry, {
      display: closed || detached ? 'none' : 'flex',
    });
    Object.assign(resize.style, resizeHandleStyle(placement));
    if (island) {
      island = clampPoint(island, launcher.offsetWidth, launcher.offsetHeight);
      Object.assign(launcher.style, { left: `${island.left}px`, top: `${island.top}px`, right: 'auto', bottom: 'auto' });
    }
    let launcherLabel = 'Open devtools';
    if (detached)
      launcherLabel = 'Return devtools to wallpaper';
    else if (panelTargetOpen)
      launcherLabel = 'Hide devtools';
    launcher.setAttribute('aria-label', launcherLabel);
    launcher.setAttribute('aria-expanded', String(panelTargetOpen && !detached));
    launcher.title = detached ? launcherLabel : `${launcherLabel} · Drag to move`;
  }

  function clampPoint(point: Point, paneWidth: number, paneHeight: number): Point {
    return {
      left: Math.max(0, Math.min(point.left, Math.max(0, window.innerWidth - paneWidth))),
      top: Math.max(0, Math.min(point.top, Math.max(0, window.innerHeight - paneHeight))),
    };
  }

  function saveGeometry(): void {
    writeSetting(`${storageKey}:width`, String(width));
    writeSetting(`${storageKey}:height`, String(height));
    if (placement === 'floating' && floating)
      writeSetting(`${storageKey}:floating`, JSON.stringify(floating));
  }

  function setPaneInteractivity(interactive: boolean): void {
    pane.style.pointerEvents = interactive ? 'auto' : 'none';
    if (interactive)
      pane.removeAttribute('inert');
    else
      pane.setAttribute('inert', '');
  }

  function cancelPanelMotion(): void {
    paneAnimation?.cancel();
    frameAnimation?.cancel();
    paneAnimation = undefined;
    frameAnimation = undefined;
    pane.style.removeProperty('will-change');
    pane.style.removeProperty('transform');
    pane.style.removeProperty('opacity');
    frame.style.removeProperty('opacity');
  }

  function setPanelOpen(open: boolean, animate: boolean): void {
    panelTargetOpen = open;
    const generation = ++motionGeneration;
    cancelPanelMotion();
    if (!animate || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      closed = !open;
      layout();
      setPaneInteractivity(open);
      return;
    }
    closed = false;
    layout();
    setPaneInteractivity(false);
    const paneRect = pane.getBoundingClientRect();
    const islandRect = launcher.getBoundingClientRect();
    const origin = panelOrigin(islandRect, paneRect);
    const expanded = { transform: 'none', borderRadius: '12px', opacity: 1 };
    const keyframes = open
      ? [origin, expanded]
      : [expanded, origin];
    try {
      pane.style.willChange = 'transform, opacity';
      paneAnimation = pane.animate(keyframes, {
        duration: open ? 240 : 160,
        easing: open ? 'cubic-bezier(0.16, 1, 0.3, 1)' : 'cubic-bezier(0.4, 0, 1, 1)',
        fill: 'both',
      });
      frameAnimation = frame.animate(open ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 1 }, { opacity: 0 }], {
        duration: open ? 160 : 110,
        delay: open ? 50 : 0,
        easing: 'ease-out',
        fill: 'both',
      });
      void Promise.allSettled([paneAnimation.finished, frameAnimation.finished]).then(() => {
        if (generation !== motionGeneration || disposed)
          return;
        cancelPanelMotion();
        closed = !open;
        layout();
        setPaneInteractivity(open);
      });
    }
    catch {
      cancelPanelMotion();
      closed = !open;
      layout();
      setPaneInteractivity(open);
    }
  }

  const backend = createBackend(pinia, (command) => {
    if (command.type === 'shell-drag') {
      handlePaneDrag(command);
      return;
    }
    switch (command.action) {
      case 'right': case 'bottom':
        placement = command.action;
        writeSetting(`${storageKey}:placement`, placement);
        closePopup();
        setPanelOpen(true, false);
        writeSetting(`${storageKey}:open`, 'open');
        break;
      case 'close':
        closePopup();
        setPanelOpen(false, true);
        writeSetting(`${storageKey}:open`, 'closed');
        break;
      case 'attach':
        closePopup();
        setPanelOpen(true, false);
        writeSetting(`${storageKey}:open`, 'open');
        break;
      case 'detach':
        popupToken = command.token ?? null;
        writeSetting(`${storageKey}:popup`, popupToken ?? '');
        break;
      default: throw new TypeError('Unknown dock action.');
    }
    backend.updateShell(placement, detached);
    layout();
  });
  setActivePinia(previousPinia);
  function attach(): void {
    closePopup();
    setPanelOpen(true, false);
    writeSetting(`${storageKey}:open`, 'open');
    layout();
    backend.updateShell(placement, false);
  }
  let islandDragging: { pointerId: number; startX: number; startY: number; point: Point } | undefined;
  let suppressIslandClick = false;
  launcher.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || islandDragging)
      return;
    suppressIslandClick = false;
    islandDragging = { pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, point: island ?? { left: launcher.offsetLeft, top: launcher.offsetTop } };
    launcher.setPointerCapture?.(event.pointerId);
  });
  launcher.addEventListener('pointermove', (event) => {
    if (islandDragging?.pointerId !== event.pointerId)
      return;
    const x = event.clientX - islandDragging.startX;
    const y = event.clientY - islandDragging.startY;
    if (Math.abs(x) + Math.abs(y) < 3)
      return;
    suppressIslandClick = true;
    launcher.dataset.dragging = 'true';
    island = clampPoint({ left: islandDragging.point.left + x, top: islandDragging.point.top + y }, launcher.offsetWidth, launcher.offsetHeight);
    layout();
  });
  const stopIslandDrag = (event: PointerEvent) => {
    if (islandDragging?.pointerId !== event.pointerId)
      return;
    islandDragging = undefined;
    launcher.dataset.dragging = 'false';
    if (island)
      writeSetting(`${storageKey}:island`, JSON.stringify(island));
    if (event.type === 'pointercancel')
      suppressIslandClick = false;
  };
  launcher.addEventListener('pointerup', stopIslandDrag);
  launcher.addEventListener('pointercancel', stopIslandDrag);
  launcher.addEventListener('lostpointercapture', stopIslandDrag);
  launcher.addEventListener('click', () => {
    if (suppressIslandClick) {
      suppressIslandClick = false;
      return;
    }
    if (detached) {
      attach();
      return;
    }
    const next = !panelTargetOpen;
    setPanelOpen(next, true);
    writeSetting(`${storageKey}:open`, next ? 'open' : 'closed');
  });
  launcher.addEventListener('keydown', (event) => {
    let delta: [number, number] | undefined;
    switch (event.key) {
      case 'ArrowLeft':
        delta = [-20, 0];
        break;
      case 'ArrowRight':
        delta = [20, 0];
        break;
      case 'ArrowUp':
        delta = [0, -20];
        break;
      case 'ArrowDown':
        delta = [0, 20];
        break;
    }
    if (!delta)
      return;
    event.preventDefault();
    island = clampPoint({ left: (island?.left ?? launcher.offsetLeft) + delta[0], top: (island?.top ?? launcher.offsetTop) + delta[1] }, launcher.offsetWidth, launcher.offsetHeight);
    writeSetting(`${storageKey}:island`, JSON.stringify(island));
    layout();
  });

  let dragOrigin: Point | undefined;
  function handlePaneDrag(command: Extract<Command, { type: 'shell-drag' }>): void {
    if (command.phase === 'end') {
      if (dragOrigin)
        saveGeometry();
      dragOrigin = undefined;
      return;
    }
    if (command.phase === 'start') {
      const rect = pane.getBoundingClientRect();
      if (placement === 'right')
        height = Math.max(600, height);
      // A bottom dock can be much wider than the floating pane. Keep the
      // pointer over its header, even when grabbed near the far edge.
      dragOrigin = clampPoint({
        left: rect.left + Math.max(0, command.x - (width - 24)),
        top: rect.top,
      }, width, height);
      if (placement !== 'floating') {
        placement = 'floating';
        writeSetting(`${storageKey}:placement`, placement);
        backend.updateShell(placement, detached);
      }
      return;
    }
    if (!dragOrigin || placement !== 'floating')
      return;
    // Absolute displacement from a single rect is independent of bridge lag
    // and of how many intermediate pointer events the frontend coalesced.
    floating = clampPoint({ left: dragOrigin.left + command.x, top: dragOrigin.top + command.y }, width, height);
    layout();
  }

  function onReady(event: MessageEvent<unknown>): void {
    if (event.origin !== url.origin || !ReadyValidator.Check(event.data) || !event.source)
      return;
    const source = event.source as Window;
    const isDock = source === frame.contentWindow && event.data.token === token;
    const isPopup = event.data.token === popupToken && source !== window
      && source.parent === source && (!popup || popup === source);
    if (!isDock && !isPopup)
      return;
    if (isDock && detached)
      return;
    if (isPopup) {
      const dockWindow = frame.contentWindow;
      if (dockWindow) {
        sessions.get(dockWindow)?.();
        sessions.delete(dockWindow);
      }
      popup = source;
      detached = true;
      closed = false;
      panelTargetOpen = true;
      layout();
    }
    sessions.get(source)?.();
    const channel = new MessageChannel();
    sessions.set(source, backend.connect(channel.port1));
    backend.updateShell(placement, detached);
    source.postMessage({ source: BRIDGE_SOURCE, version: BRIDGE_VERSION, kind: 'connected' }, url.origin, [channel.port2]);
  }
  window.addEventListener('message', onReady);
  window.addEventListener('resize', layout);
  const popupCheck = setInterval(() => {
    if (popup?.closed) {
      sessions.get(popup)?.();
      sessions.delete(popup);
      attach();
    }
  }, 500);

  interface ResizeOrigin { width: number; height: number; point: Point }
  let resizeStart: (ResizeOrigin & { id: number; x: number; y: number }) | undefined;
  function resizeOrigin(): ResizeOrigin {
    const rect = pane.getBoundingClientRect();
    return {
      width: Math.min(width, window.innerWidth),
      height: Math.min(height, window.innerHeight),
      point: { left: rect.left, top: rect.top },
    };
  }
  function resizeBy(origin: ResizeOrigin, dx: number, dy: number): void {
    if (placement === 'floating') {
      floating = origin.point;
      width = Math.max(320, Math.min(window.innerWidth - floating.left, origin.width + dx));
      height = Math.max(240, Math.min(window.innerHeight - floating.top, origin.height + dy));
    }
    else if (placement === 'right') {
      width = Math.max(320, Math.min(window.innerWidth, origin.width - dx));
    }
    else {
      height = Math.max(240, Math.min(window.innerHeight, origin.height - dy));
    }
    layout();
  }
  function resizeDock(event: PointerEvent): void {
    if (resizeStart && resizeStart.id === event.pointerId)
      resizeBy(resizeStart, event.clientX - resizeStart.x, event.clientY - resizeStart.y);
  }
  const stopResize = (event: PointerEvent) => {
    if (resizeStart?.id === event.pointerId) {
      resizeStart = undefined;
      saveGeometry();
    }
  };
  resize.addEventListener('pointerdown', (event) => {
    if (resizeStart || event.button !== 0)
      return;
    event.preventDefault();
    resizeStart = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      ...resizeOrigin(),
    };
    resize.setPointerCapture?.(event.pointerId);
  });
  resize.addEventListener('lostpointercapture', stopResize);
  resize.addEventListener('keydown', (event) => {
    const delta = RESIZE_DELTAS[event.key];
    if (!delta || (placement === 'right' && delta[1] !== 0) || (placement === 'bottom' && delta[0] !== 0))
      return;
    event.preventDefault();
    resizeBy(resizeOrigin(), ...delta);
    saveGeometry();
  });
  window.addEventListener('pointermove', resizeDock);
  window.addEventListener('pointerup', stopResize);
  window.addEventListener('pointercancel', stopResize);
  const removeEffects = installPreviewEffects(backend.store);
  try {
    // A sibling of body stays upright when the wallpaper is mirrored.
    document.documentElement.appendChild(host);
    layout();
  }
  catch (error) {
    dispose();
    throw error;
  }

  function dispose(): void {
    if (disposed)
      return;
    disposed = true;
    clearInterval(popupCheck);
    window.removeEventListener('message', onReady);
    window.removeEventListener('resize', layout);
    window.removeEventListener('pointermove', resizeDock);
    window.removeEventListener('pointerup', stopResize);
    window.removeEventListener('pointercancel', stopResize);
    cancelPanelMotion();
    removeEffects();
    backend.dispose();
    for (const disconnect of sessions.values()) disconnect();
    sessions.clear();
    releaseDevFiles();
    disposePinia(pinia);
    host.remove();
    if (target[RUNTIME_KEY]?.dispose === dispose)
      Reflect.deleteProperty(target, RUNTIME_KEY);
  }
  target[RUNTIME_KEY] = { host, dispose };
  return dispose;
}
