import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { PaginationMeta } from '../models/pagination.model';
import { AppButton } from './button';
import { AppIcon } from './icon';

@Component({
  selector: 'app-pagination',
  imports: [AppButton, AppIcon],
  templateUrl: './pagination.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Pagination {
  readonly meta = input.required<PaginationMeta>();
  readonly pageChange = output<number>();
}
