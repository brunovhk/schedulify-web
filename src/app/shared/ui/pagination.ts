import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { PaginationMeta } from '../models/pagination.model';

@Component({
  selector: 'app-pagination',
  templateUrl: './pagination.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Pagination {
  readonly meta = input.required<PaginationMeta>();
  readonly pageChange = output<number>();
}
