import { startPlantUmlRenderer } from './clientRenderer.js';

let started = false;

export default function PlantUmlClient(): null {
  if (!started && typeof document !== 'undefined') {
    started = true;
    queueMicrotask(() => startPlantUmlRenderer(document));
  }
  return null;
}
