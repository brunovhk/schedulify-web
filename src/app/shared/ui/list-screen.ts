import { Avatar } from './avatar';
import { Badge } from './badge';
import { AppButton } from './button';
import { AppCard } from './card';
import { ConfirmDialog } from './confirm-dialog';
import { EmptyState } from './empty-state';
import { AppControl, FormField } from './form-field';
import { AppIcon } from './icon';
import { Menu, MenuItem } from './menu';
import { PageHeader } from './page-header';
import { Pagination } from './pagination';
import { RefreshBar } from './refresh-bar';
import { Skeleton } from './skeleton';
import { TABLE_DIRECTIVES } from './table';

/** Everything a list screen (header, filters, responsive table, row menu, paging) is built from. */
export const LIST_SCREEN_UI = [
  ...TABLE_DIRECTIVES,
  Avatar,
  Badge,
  AppButton,
  AppCard,
  ConfirmDialog,
  EmptyState,
  FormField,
  AppControl,
  AppIcon,
  Menu,
  MenuItem,
  PageHeader,
  Pagination,
  RefreshBar,
  Skeleton,
] as const;
