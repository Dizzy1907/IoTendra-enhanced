export { ButtonComponent, type ButtonVariant } from './button.component';
export { DateComponent } from './date.component';
export { recall, remember } from './remember';
export { DialogComponent } from './dialog.component';
export { EmptyComponent } from './empty.component';
export { FieldComponent } from './field.component';
export { IconComponent, type IconName } from './icon.component';
export { SegmentedComponent, type SegmentOption } from './segmented.component';
export { SheetComponent } from './sheet.component';
export { StatusComponent, type StatusKind } from './status.component';
export { SwitchComponent } from './switch.component';
export { TileComponent } from './tile.component';
export { ToastHostComponent, ToastService, type ToastKind } from './toast.service';

import { ButtonComponent } from './button.component';
import { DateComponent } from './date.component';
import { DialogComponent } from './dialog.component';
import { EmptyComponent } from './empty.component';
import { FieldComponent } from './field.component';
import { IconComponent } from './icon.component';
import { SegmentedComponent } from './segmented.component';
import { SheetComponent } from './sheet.component';
import { StatusComponent } from './status.component';
import { SwitchComponent } from './switch.component';
import { TileComponent } from './tile.component';

/** Everything a page needs: `imports: [UI]`. */
export const UI = [
  ButtonComponent,
  DateComponent,
  DialogComponent,
  EmptyComponent,
  FieldComponent,
  IconComponent,
  SegmentedComponent,
  SheetComponent,
  StatusComponent,
  SwitchComponent,
  TileComponent,
] as const;
