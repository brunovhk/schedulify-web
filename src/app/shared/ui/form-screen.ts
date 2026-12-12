import { AppButton } from './button';
import { AppCard } from './card';
import { EmptyState } from './empty-state';
import { FieldError } from './field-error';
import { AppControl, FormField } from './form-field';
import { AppIcon } from './icon';
import { PageHeader } from './page-header';
import { Skeleton } from './skeleton';
import { AppSwitch } from './switch';

/** Everything a create/edit screen (header, card with fields, switches, actions) is built from. */
export const FORM_SCREEN_UI = [
  AppButton,
  AppCard,
  AppControl,
  AppIcon,
  AppSwitch,
  EmptyState,
  FieldError,
  FormField,
  PageHeader,
  Skeleton,
] as const;
