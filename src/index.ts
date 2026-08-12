import type { RspressPlugin } from '@rspress/core';
import { remarkPlantUml } from './remarkPlantUml.js';

export { remarkPlantUml } from './remarkPlantUml.js';

export function pluginPlantUml(): RspressPlugin {
  return {
    name: 'rspress-plugin-plantuml',
    markdown: {
      remarkPlugins: [remarkPlantUml],
    },
  };
}
