import { defineConfig } from '@rspress/core';
import { pluginPlantUml } from 'rspress-plugin-plantuml';

export default defineConfig({
  plugins: [pluginPlantUml()],
});
