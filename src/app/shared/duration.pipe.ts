import { Pipe, PipeTransform } from '@angular/core';
import { formatDuration } from './formatters';

/** A length in minutes as "45 min" or "1 h 30 min". Pure, so it is not recomputed on every check. */
@Pipe({ name: 'duration' })
export class DurationPipe implements PipeTransform {
  transform(minutes: number): string {
    return formatDuration(minutes);
  }
}
