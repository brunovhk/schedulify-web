/** Small DOM helpers for component tests. */

export function find(root: ParentNode, selector: string): HTMLElement {
  const match = root.querySelector(selector);

  if (!(match instanceof HTMLElement)) {
    throw new Error(`Missing element: ${selector}`);
  }

  return match;
}

export function findInput(root: ParentNode, selector: string): HTMLInputElement {
  const match = find(root, selector);

  if (!(match instanceof HTMLInputElement)) {
    throw new Error(`Not an input: ${selector}`);
  }

  return match;
}

export function findSelect(root: ParentNode, selector: string): HTMLSelectElement {
  const match = find(root, selector);

  if (!(match instanceof HTMLSelectElement)) {
    throw new Error(`Not a select: ${selector}`);
  }

  return match;
}

/** The element a `RouterTestingHarness` rendered its routed component into. */
export function routedElement(harness: { routeNativeElement: HTMLElement | null }): HTMLElement {
  if (harness.routeNativeElement === null) {
    throw new Error('Nothing was routed.');
  }

  return harness.routeNativeElement;
}

export function textOf(root: ParentNode, selector: string): string {
  return root.querySelector(selector)?.textContent.trim() ?? '';
}

export function typeInto(root: ParentNode, selector: string, value: string): void {
  const field = find(root, selector);

  if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement)) {
    throw new Error(`Not a text field: ${selector}`);
  }

  field.value = value;
  field.dispatchEvent(new Event('input'));
}

export function buttonLabelled(root: ParentNode, label: string): HTMLButtonElement {
  const match = Array.from(root.querySelectorAll('button')).find(
    (button) => button.textContent.trim() === label,
  );

  if (!match) {
    throw new Error(`Missing button: ${label}`);
  }

  return match;
}
