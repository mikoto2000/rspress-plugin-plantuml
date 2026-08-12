import type { RspressPlugin } from '@rspress/core';
import { fileURLToPath } from 'node:url';
import { remarkPlantUml } from './remarkPlantUml.js';

export { remarkPlantUml } from './remarkPlantUml.js';

export function pluginPlantUml(): RspressPlugin {
  return {
    name: 'rspress-plugin-plantuml',
    markdown: {
      remarkPlugins: [remarkPlantUml],
    },
    globalUIComponents: [
      fileURLToPath(new URL('./PlantUmlClient.js', import.meta.url)),
    ],
    globalStyles: fileURLToPath(new URL('../plantuml.css', import.meta.url)),
  };
}
