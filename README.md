# rspress-plugin-plantuml

Render fenced `plantuml` blocks as inline SVG when an Rspress page is displayed.
Rendering is performed by the JavaScript-only [`@plantuml/core`](https://www.npmjs.com/package/@plantuml/core)
engine in the browser; the Rspress build does not render diagrams.

## Requirements

- Node.js 20 or newer
- Rspress 2

Java, a PlantUML JAR, an OS-installed Graphviz executable, and a PlantUML
Server are **not required**. `@plantuml/core` includes its JavaScript Graphviz
layout engine.

## Install

```bash
npm install rspress-plugin-plantuml
```

## Configure Rspress

```ts
import { defineConfig } from '@rspress/core';
import { pluginPlantUml } from 'rspress-plugin-plantuml';

export default defineConfig({
  plugins: [pluginPlantUml()],
});
```

## Write a diagram

````markdown
```plantuml
@startuml
Alice -> Bob: Hello
Bob --> Alice: Hi
@enduml
```
````

The fenced block becomes a placeholder at compile time. When the page is
displayed, the browser renders it into a sanitized inline `<svg>`. Other fenced
languages are left unchanged. Client-side navigation is observed, so diagrams
on subsequently visited pages are rendered as well.

Because rendering happens in the browser, invalid syntax does not fail the
Rspress build. Rendering failures are shown in the diagram's place on the page.

## Includes, sprites, and themes

This plugin intentionally provides no file-system or network include adapter:

- `!include` does not read arbitrary files from the project.
- `!includeurl` does not make HTTP requests.
- The optional heavyweight sprite libraries are not shipped in the current
  `@plantuml/core` npm package. Inline sprite definitions remain engine syntax.
- Themes and standard-library items are limited to resources compiled or
  bundled by the installed `@plantuml/core` version.

If a requested resource is unavailable, rendering fails; the plugin does not
fall back to Java, a server, or external commands.

## Security

Generated SVG is parsed in the browser before insertion. Script-capable
elements, event-handler attributes, and `javascript:`, `vbscript:`, or `data:`
URL attributes are removed. Failed renderings are never silently retained as
code blocks.
