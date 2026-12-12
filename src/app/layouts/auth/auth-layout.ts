import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Brand } from '../../shared/ui/brand';
import { AppCard } from '../../shared/ui/card';

@Component({
  selector: 'app-auth-layout',
  imports: [RouterOutlet, Brand, AppCard],
  templateUrl: './auth-layout.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AuthLayout {}
