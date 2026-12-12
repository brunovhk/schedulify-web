import { Directive, input } from '@angular/core';

/*
 * A responsive table. From the `lg` breakpoint it is a regular table; below it every row becomes a
 * card whose cells show their column name (the `appCell` label) next to the value. The explicit
 * roles keep the table semantics when the elements are laid out as blocks.
 */

@Directive({
  selector: 'table[appTable]',
  host: { role: 'table', class: 'block w-full text-left text-sm lg:table' },
})
export class AppTable {}

@Directive({
  selector: 'thead[appTableHead]',
  host: {
    role: 'rowgroup',
    class:
      'hidden border-b border-slate-200 bg-slate-50/70 text-xs font-semibold tracking-wide text-slate-600 uppercase lg:table-header-group',
  },
})
export class AppTableHead {}

@Directive({
  selector: 'th[appHeadCell]',
  host: { role: 'columnheader', class: 'px-4 py-3 font-semibold' },
})
export class AppHeadCell {}

@Directive({
  selector: 'tbody[appTableBody]',
  host: {
    role: 'rowgroup',
    class:
      'block space-y-3 p-3 lg:table-row-group lg:space-y-0 lg:divide-y lg:divide-slate-100 lg:p-0',
  },
})
export class AppTableBody {}

@Directive({
  selector: 'tr[appRow]',
  host: {
    role: 'row',
    class:
      'relative block rounded-card border border-slate-200 bg-white p-4 lg:table-row lg:rounded-none lg:border-0 lg:p-0 lg:hover:bg-slate-50/60',
  },
})
export class AppRow {}

@Directive({
  selector: 'td[appCell]',
  host: {
    role: 'cell',
    '[attr.data-label]': 'appCell()',
    class:
      'flex items-start justify-between gap-4 py-1.5 text-right before:pt-0.5 before:text-left before:text-xs before:font-medium before:text-slate-500 before:content-[attr(data-label)] lg:table-cell lg:px-4 lg:py-3.5 lg:text-left lg:before:content-none',
  },
})
export class AppCell {
  /** The column name shown next to the value when the row is a card. */
  readonly appCell = input.required<string>();
}

/** The cell that holds a row's actions; on cards it sits in the top-right corner. */
@Directive({
  selector: 'td[appActionsCell]',
  host: {
    role: 'cell',
    class: 'absolute top-2 right-2 lg:static lg:table-cell lg:px-4 lg:py-2.5 lg:text-right',
  },
})
export class AppActionsCell {}

export const TABLE_DIRECTIVES = [
  AppTable,
  AppTableHead,
  AppHeadCell,
  AppTableBody,
  AppRow,
  AppCell,
  AppActionsCell,
] as const;
