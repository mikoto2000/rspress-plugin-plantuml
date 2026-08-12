# rspress-plugin-plantuml

Render fenced `plantuml` blocks as PNG data URLs while Rspress compiles Markdown.
Rendering is performed by the JavaScript-only [`@plantuml/core`](https://www.npmjs.com/package/@plantuml/core)
engine during `rspress dev` and `rspress build`; no PlantUML renderer is shipped
to the browser.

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

The fenced block is replaced at compile time with an `<img>` whose `src` is a
`data:image/png;base64,...` URL.
Other fenced languages are left unchanged. Rendered results are cached in
memory by a SHA-256 hash of the source for the lifetime of the Rspress process.

Invalid syntax fails the Markdown build with the source Markdown path and line
when Rspress provides them. Because `@plantuml/core` represents syntax failures
as an SVG error diagram, the plugin recognizes that output and converts it into
a build error.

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

The SVG returned by `@plantuml/core` is only an intermediate build artifact. It
is sanitized and rasterized to PNG before insertion, so generated SVG markup is
not embedded in the page. Failed renderings are never silently retained as code
blocks.
