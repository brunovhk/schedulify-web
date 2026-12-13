import { ChangeDetectionStrategy, Component, output } from '@angular/core';
import { AppButton } from '../../shared/ui/button';
import { DEMO_ACCOUNTS, DemoAccount } from './demo-accounts';

/** Lists the demo accounts under the sign-in form and lets a visitor fill the form with one. */
@Component({
  selector: 'app-demo-access',
  imports: [AppButton],
  templateUrl: './demo-access.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DemoAccess {
  readonly picked = output<DemoAccount>();

  protected readonly accounts = DEMO_ACCOUNTS;
}
