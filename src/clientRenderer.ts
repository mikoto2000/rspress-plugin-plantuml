import { attachDiagramViewer, closeDetachedViewer } from './diagramViewer.js';
import { sanitizeSvg } from './sanitizeSvg.js';

export type ClientPlantUmlEngine = (source: string) => Promise<string>;

type PlantUmlRoot = Pick<Document, 'querySelectorAll'>;
type MutationSubscription = (callback: () => void) => () => void;

export async function renderPlantUmlElements(
  root: PlantUmlRoot,
  engine: ClientPlantUmlEngine = renderWithPlantUmlCore,
): Promise<void> {
  const elements = root.querySelectorAll<HTMLElement>(
    '[data-plantuml-source]:not([data-plantuml-rendered])',
  );

  for (const element of elements) {
    await renderElement(element, engine);
  }
}

export function startPlantUmlRenderer(
  root: Document,
  engine: ClientPlantUmlEngine = renderWithPlantUmlCore,
  subscribe: MutationSubscription = subscribeToDomMutations,
): () => void {
  const sequentialEngine = serializeEngine(engine);
  void renderPlantUmlElements(root, sequentialEngine);
  return subscribe(() => {
    closeDetachedViewer(root);
    void renderPlantUmlElements(root, sequentialEngine);
  });
}

function serializeEngine(engine: ClientPlantUmlEngine): ClientPlantUmlEngine {
  let queue = Promise.resolve();
  return source => {
    const result = queue.then(() => engine(source));
    queue = result.then(
      () => undefined,
      () => undefined,
    );
    return result;
  };
}

function subscribeToDomMutations(callback: () => void): () => void {
  const observer = new MutationObserver(callback);
  observer.observe(document.documentElement, { childList: true, subtree: true });
  return () => observer.disconnect();
}

async function renderElement(
  element: HTMLElement,
  engine: ClientPlantUmlEngine,
): Promise<void> {
  const source = element.dataset.plantumlSource;
  if (source === undefined || element.hasAttribute('data-plantuml-rendered')) return;

  element.dataset.plantumlRendered = 'pending';
  try {
    element.innerHTML = sanitizeSvg(await engine(source), element.ownerDocument);
    element.dataset.plantumlRendered = 'true';
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    element.textContent = `PlantUML rendering failed: ${detail}`;
    element.dataset.plantumlRendered = 'error';
    return;
  }

  const svg = element.querySelector('svg');
  if (svg) attachDiagramViewer(element, svg);
}

async function renderWithPlantUmlCore(source: string): Promise<string> {
  await import('@plantuml/core/viz-global.js');
  const { renderToString } = await import('@plantuml/core');
  return new Promise<string>((resolve, reject) => {
    renderToString(source.split(/\r?\n/), resolve, message => {
      reject(new Error(String(message)));
    });
  });
}
