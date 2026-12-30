const openViewers = new WeakMap<Document, {
  host: HTMLElement;
  close: (restoreFocus: boolean) => void;
}>();

const viewerMarkup = `
  <style>
    .inline { display: flow-root; }
    .inline > slot::slotted(svg) { cursor: zoom-in; }
    button {
      appearance: none;
      border: 1px solid currentColor;
      border-radius: 0.375rem;
      background: Canvas;
      color: CanvasText;
      cursor: pointer;
      font: inherit;
      padding: 0.25rem 0.625rem;
    }
    dialog {
      position: fixed;
      inset: 0;
      box-sizing: border-box;
      width: 96dvw;
      height: 94dvh;
      max-width: none;
      max-height: none;
      padding: 0;
      margin: auto;
      border: 1px solid GrayText;
      border-radius: 0.5rem;
      background: Canvas;
      color: CanvasText;
      overflow: hidden;
      overscroll-behavior: none;
    }
    dialog[open] { display: flex; flex-direction: column; }
    dialog::backdrop { background: rgb(0 0 0 / 65%); }
    .toolbar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.5rem;
      padding: 0.5rem;
      border-bottom: 1px solid GrayText;
    }
    .close { margin-inline-start: auto; }
    .viewport {
      position: relative;
      flex: 1;
      min-height: 1px;
      overflow: clip;
      cursor: grab;
      touch-action: none;
      user-select: none;
    }
    .viewport.dragging { cursor: grabbing; }
    .stage { position: absolute; top: 50%; left: 50%; transform-origin: 0 0; }
    .stage > slot::slotted(svg) {
      display: block;
      width: 100% !important;
      height: 100% !important;
      max-width: none !important;
      max-height: none !important;
    }
  </style>
  <div class="inline"><slot></slot></div>
  <button type="button" aria-haspopup="dialog">図を開く</button>
  <template>
    <dialog aria-label="PlantUML 図ビューアー">
      <div class="toolbar">
        <button type="button" class="fit">全体を表示</button>
        <button type="button" class="reset">100%に戻す</button>
        <button type="button" class="close" aria-label="閉じる" autofocus>×</button>
      </div>
      <div class="viewport"><div class="stage"><slot></slot></div></div>
    </dialog>
  </template>
`;

export function attachDiagramViewer(host: HTMLElement, svg: SVGSVGElement): void {
  const document = host.ownerDocument;
  if (
    typeof document.createElement('dialog').showModal !== 'function' ||
    typeof document.createElement('slot').assign !== 'function'
  ) return;

  const shadow = host.attachShadow({ mode: 'open', slotAssignment: 'manual' });
  shadow.innerHTML = viewerMarkup;
  const inline = shadow.querySelector<HTMLElement>('.inline')!;
  const inlineSlot = inline.querySelector('slot')!;
  const trigger = shadow.querySelector('button')!;
  const template = shadow.querySelector('template')!;
  inlineSlot.assign(svg);

  trigger.addEventListener('click', open);
  trigger.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === ' ') event.stopPropagation();
  });
  svg.addEventListener('click', event => {
    if (!event.defaultPrevented && !isDiagramLink(event)) open();
  });

  function open(): void {
    if (openViewers.has(document) || !host.isConnected) return;

    const { width, height } = originalSize(svg);
    const dialog = template.content.firstElementChild!.cloneNode(true) as HTMLDialogElement;
    const viewport = dialog.querySelector<HTMLElement>('.viewport')!;
    const stage = dialog.querySelector<HTMLElement>('.stage')!;
    const viewerSlot = stage.querySelector('slot')!;
    const closeButton = dialog.querySelector<HTMLButtonElement>('.close')!;
    const listeners = new AbortController();
    const options = { signal: listeners.signal };
    let scale = 1;
    let x = 0;
    let y = 0;
    let drag: { id: number; x: number; y: number } | undefined;

    function updateTransform(): void {
      stage.style.transform = `translate(${x}px, ${y}px) scale(${scale}) translate(-50%, -50%)`;
    }

    function fitScale(): number {
      const bounds = viewport.getBoundingClientRect();
      return Math.min(1, bounds.width / width, bounds.height / height);
    }

    function reset(nextScale: number): void {
      scale = nextScale;
      x = 0;
      y = 0;
      updateTransform();
    }

    function endDrag(pointerId = drag?.id): void {
      if (!drag || pointerId !== drag.id) return;
      const { id } = drag;
      drag = undefined;
      viewport.classList.remove('dragging');
      if (viewport.hasPointerCapture(id)) viewport.releasePointerCapture(id);
    }

    function close(restoreFocus: boolean): void {
      if (openViewers.get(document)?.host !== host) return;
      openViewers.delete(document);
      listeners.abort();
      endDrag();
      inlineSlot.assign(svg);
      inline.style.minHeight = '';
      host.removeAttribute('data-plantuml-viewing');
      if (dialog.open) dialog.close();
      dialog.remove();
      if (restoreFocus && host.isConnected) trigger.focus({ preventScroll: true });
    }

    dialog.addEventListener('keydown', event => event.stopPropagation(), options);
    dialog.addEventListener('cancel', event => {
      event.preventDefault();
      close(true);
    }, options);
    dialog.addEventListener('close', () => close(true), options);
    closeButton.addEventListener('click', () => close(true), options);
    dialog.querySelector('.fit')!.addEventListener('click', () => reset(fitScale()), options);
    dialog.querySelector('.reset')!.addEventListener('click', () => reset(1), options);

    dialog.addEventListener('wheel', event => {
      if (!event.ctrlKey) return;
      event.preventDefault();
      if (!event.composedPath().includes(viewport)) return;

      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? viewport.clientHeight : 1;
      const rect = viewport.getBoundingClientRect();
      const cursorX = event.clientX - (rect.left + rect.width / 2);
      const cursorY = event.clientY - (rect.top + rect.height / 2);
      const minimum = Math.min(0.1, fitScale());
      const nextScale = Math.max(minimum, Math.min(8, scale * Math.exp(-event.deltaY * unit * 0.002)));
      const ratio = nextScale / scale;
      x = cursorX - (cursorX - x) * ratio;
      y = cursorY - (cursorY - y) * ratio;
      scale = nextScale;
      updateTransform();
    }, { ...options, passive: false });

    viewport.addEventListener('pointerdown', event => {
      if (drag || event.button !== 0 || isDiagramLink(event)) return;
      viewport.setPointerCapture(event.pointerId);
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
      viewport.classList.add('dragging');
    }, options);
    viewport.addEventListener('pointermove', event => {
      if (drag?.id !== event.pointerId) return;
      x += event.clientX - drag.x;
      y += event.clientY - drag.y;
      drag.x = event.clientX;
      drag.y = event.clientY;
      updateTransform();
    }, options);
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
      viewport.addEventListener(type, event => endDrag(event.pointerId), options);
    }

    inline.style.minHeight = `${inline.getBoundingClientRect().height}px`;
    stage.style.width = `${width}px`;
    stage.style.height = `${height}px`;
    updateTransform();
    trigger.focus({ preventScroll: true });
    host.setAttribute('data-plantuml-viewing', '');
    shadow.append(dialog);
    viewerSlot.assign(svg);
    openViewers.set(document, { host, close });
    dialog.showModal();
  }
}

export function closeDetachedViewer(document: Document): void {
  const viewer = openViewers.get(document);
  if (viewer && !viewer.host.isConnected) viewer.close(false);
}

function isDiagramLink(event: Event): boolean {
  return event.composedPath().some(target =>
    target instanceof Element && target.localName === 'a' &&
    (target.hasAttribute('href') || target.hasAttribute('xlink:href')),
  );
}

function originalSize(svg: SVGSVGElement): { width: number; height: number } {
  const viewBox = svg.viewBox.baseVal;
  const rect = svg.getBoundingClientRect();
  const width = absolutePixels(svg.style.width) ?? absolutePixels(svg.getAttribute('width'));
  const height = absolutePixels(svg.style.height) ?? absolutePixels(svg.getAttribute('height'));
  return {
    width: width ?? (viewBox.width || rect.width || 300),
    height: height ?? (viewBox.height || rect.height || 150),
  };
}

const pixelsPerUnit: Record<string, number> = {
  px: 1,
  in: 96,
  cm: 96 / 2.54,
  mm: 96 / 25.4,
  q: 96 / 101.6,
  pt: 96 / 72,
  pc: 16,
};

function absolutePixels(value: string | null): number | undefined {
  const match = value?.trim().match(/^(\+?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)(px|in|cm|mm|q|pt|pc)?$/i);
  if (!match) return undefined;
  const pixels = Number(match[1]) * pixelsPerUnit[match[2]?.toLowerCase() ?? 'px'];
  return Number.isFinite(pixels) && pixels > 0 ? pixels : undefined;
}
