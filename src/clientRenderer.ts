export type ClientPlantUmlEngine = (source: string) => Promise<string>;

type PlantUmlRoot = Pick<Document, 'querySelectorAll'>;

export async function renderPlantUmlElements(
  root: PlantUmlRoot,
  engine: ClientPlantUmlEngine = renderWithPlantUmlCore,
): Promise<void> {
  const elements = root.querySelectorAll<HTMLElement>(
    '[data-plantuml-source]:not([data-plantuml-rendered])',
  );

  await Promise.all([...elements].map(element => renderElement(element, engine)));
}

async function renderElement(
  element: HTMLElement,
  engine: ClientPlantUmlEngine,
): Promise<void> {
  const source = element.dataset.plantumlSource;
  if (source === undefined) return;

  element.dataset.plantumlRendered = 'pending';
  try {
    element.innerHTML = await engine(source);
    element.dataset.plantumlRendered = 'true';
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    element.textContent = `PlantUML rendering failed: ${detail}`;
    element.dataset.plantumlRendered = 'error';
  }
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
