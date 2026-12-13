import type { useDevtoolsStore } from './store';
import { watchEffect } from 'vue';

/**
 * Match the web renderer's filter order and neutral midpoint. Keep the dock
 * outside the affected subtree and leave the wallpaper's inline styles alone.
 */
export function installPreviewEffects(store: ReturnType<typeof useDevtoolsStore>): () => void {
  const sheet = document.createElement('style');
  sheet.dataset.wePreview = '';
  document.head.appendChild(sheet);
  const stop = watchEffect(() => {
    const values = store.currentValues;
    const flip = values.alignmentfliph?.value === true;
    const colors = values.wec_e?.value === true;
    if (!flip && !colors) {
      sheet.textContent = '';
      return;
    }

    const declarations = ['min-height: 100vh'];
    if (flip)
      declarations.push('scale: -1 1 !important');
    if (colors) {
      const factor = (key: string) => {
        const value = values[key]?.value;
        return typeof value === 'number' && Number.isFinite(value) ? value / 50 : 1;
      };
      const hue = (factor('wec_hue') - 1) * 180;
      const filter = `contrast(${factor('wec_con')}) brightness(${factor('wec_brs')}) saturate(${factor('wec_sa')}) hue-rotate(${hue}deg)`;
      declarations.push(`filter: ${filter} !important`);
    }
    sheet.textContent = `body { ${declarations.join('; ')} }`;
  });
  return () => {
    stop();
    sheet.remove();
  };
}
