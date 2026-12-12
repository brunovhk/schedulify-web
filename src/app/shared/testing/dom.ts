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
  // Dates format with a narrow no-break space before AM/PM; compare with a plain one.
  return root.querySelector(selector)?.textContent.replaceAll('\u202f', ' ').trim() ?? '';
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
    (button) => button.textContent.replaceAll('\u202f', ' ').trim() === label,
  );

  if (!match) {
    throw new Error(`Missing button: ${label}`);
  }

  return match;
}

/** Picks the option of a `<select>` whose text contains `label`, as a user would. */
export function choose(root: ParentNode, selector: string, label: string): void {
  const select = root.querySelector(selector);

  if (!(select instanceof HTMLSelectElement)) {
    throw new Error(`Not a select: ${selector}`);
  }

  const option = Array.from(select.options).find((item) => item.textContent.includes(label));

  if (!option) {
    throw new Error(`Missing option: ${label}`);
  }

  select.value = option.value;
  select.dispatchEvent(new Event('change'));
}

/**
 * Opens the menu button labelled `label` (the `index`-th one when several share the label) and
 * waits for the menu, which renders in an overlay.
 */
export async function openMenu(
  root: ParentNode,
  label: string,
  settle: () => Promise<void>,
  index = 0,
): Promise<void> {
  const trigger = Array.from(root.querySelectorAll('button[aria-haspopup="menu"]')).filter(
    (button) => button.getAttribute('aria-label') === label,
  )[index];

  if (!(trigger instanceof HTMLButtonElement)) {
    throw new Error(`Missing menu button: ${label}`);
  }

  trigger.click();
  await settle();
}

/** Closes the open menu the way a keyboard user would. */
export async function closeMenu(settle: () => Promise<void>): Promise<void> {
  document
    .querySelector('[role="menu"]')
    ?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  await settle();
}

/** The entries of the open menu, by their accessible name (or their text when they have none). */
export function menuItems(): string[] {
  return Array.from(document.querySelectorAll('[role="menuitem"]')).map(
    (item) => item.getAttribute('aria-label') ?? item.textContent.trim(),
  );
}

/** A menu entry of the open menu, found by its accessible name or its text. */
export function menuItem(label: string): HTMLElement {
  const match = Array.from(document.querySelectorAll<HTMLElement>('[role="menuitem"]')).find(
    (item) => (item.getAttribute('aria-label') ?? item.textContent.trim()) === label,
  );

  if (!match) {
    throw new Error(`Missing menu item: ${label}`);
  }

  return match;
}

/** Types into a combobox and waits for its suggestions (`settle` should also wait a macrotask). */
export async function searchCombobox(
  root: ParentNode,
  selector: string,
  term: string,
  settle: () => Promise<void>,
): Promise<void> {
  const field = findInput(root, selector);

  field.dispatchEvent(new Event('focus'));
  field.value = term;
  field.dispatchEvent(new Event('input'));

  // The search starts after a debounce; wait until the list stopped saying "Searching…".
  for (let attempt = 0; attempt < 50; attempt += 1) {
    await settle();
    const list = document.querySelector('[role="listbox"]');

    if (list !== null && !list.textContent.includes('Searching…')) {
      return;
    }
  }

  throw new Error(`The suggestions for "${term}" never arrived.`);
}

/** Clicks the suggestion whose text contains `label` in the open combobox list. */
export function pickSuggestion(label: string): void {
  const option = Array.from(document.querySelectorAll<HTMLElement>('[role="option"]')).find(
    (item) => item.textContent.includes(label),
  );

  if (!option) {
    throw new Error(`Missing suggestion: ${label}`);
  }

  option.click();
}

/** The labels currently suggested by the open combobox list. */
export function suggestions(): string[] {
  return Array.from(document.querySelectorAll('[role="option"] .font-medium')).map((label) =>
    label.textContent.trim(),
  );
}

/** Waits a macrotask, which is how long the combobox needs to start a search. */
export function nextTask(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 20);
  });
}

/** The visible text of the entries of the open menu. */
export function menuTexts(): string[] {
  return Array.from(document.querySelectorAll('[role="menuitem"]')).map((item) =>
    item.textContent.trim(),
  );
}

/** Clicks a day of the day picker, going to its month first when it is not on display. */
export async function pickDay(
  root: ParentNode,
  day: string,
  settle: () => Promise<void>,
): Promise<void> {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const button = root.querySelector<HTMLButtonElement>(`app-day-picker [data-day="${day}"]`);

    if (button) {
      button.click();
      await settle();
      return;
    }
    find(root, 'app-day-picker [aria-label="Next month"]').click();
    await settle();
  }

  throw new Error(`The day ${day} is not in the day picker.`);
}
