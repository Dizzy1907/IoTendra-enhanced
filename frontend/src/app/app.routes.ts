import { Routes } from '@angular/router';
import { AuthComponent } from './auth.component';
import { AuthGuard } from './guards/auth.guard';
import { adminGuard } from './guards/admin.guard';
import { roleGuard } from './guards/role.guard';
import { guestGuard } from './guards/guest.guard';
import { ShellComponent } from './shell/shell.component';
import { HomeComponent } from './home/home.component';
import { SettingsUsersComponent } from './settings/users.component';
import { SettingsContactsComponent } from './settings/contacts.component';
import { ScenesComponent } from './scenes/scenes.component';
import { ProfileComponent } from './profile/profile.component';
import { SettingsComponent } from './settings/settings.component';
import { SettingsDevicesComponent } from './settings/devices.component';
import { SettingsRoomsComponent } from './settings/rooms.component';
import { RulesComponent } from './rules/rules.component';
import { SupportComponent } from './support/support.component';
import { ActivityComponent } from './activity/activity.component';
import { UiPreviewComponent } from './ui-preview/ui-preview.component';

// Pages not rebuilt yet keep their old components inside the new shell.
export const routes: Routes = [
  // '' and '**' go through /login, whose guestGuard sends signed-in users to /<Role>/home.
  { path: '', pathMatch: 'full', redirectTo: '/login' },
  { path: 'login', component: AuthComponent, canActivate: [guestGuard] }, // signed in: to /<Role>/home
  { path: 'activations/:token', component: AuthComponent },

  {
    path: ':role',
    component: ShellComponent,
    canActivate: [AuthGuard, roleGuard],
    children: [
      { path: '', redirectTo: 'home', pathMatch: 'full' },
      { path: 'home', component: HomeComponent },
      { path: 'scenes', component: ScenesComponent },
      { path: 'rules', component: RulesComponent, canActivate: [adminGuard] },
      { path: 'activity', component: ActivityComponent, canActivate: [adminGuard] },
      { path: 'logs', redirectTo: 'activity', pathMatch: 'full' },
      {
        path: 'settings',
        component: SettingsComponent,
        canActivate: [adminGuard],
        children: [
          { path: '', redirectTo: 'devices', pathMatch: 'full' },
          { path: 'devices', component: SettingsDevicesComponent },
          { path: 'rooms', component: SettingsRoomsComponent },
          { path: 'users', component: SettingsUsersComponent },
          { path: 'contacts', component: SettingsContactsComponent },
        ],
      },
      { path: 'profile', component: ProfileComponent },
      { path: 'support', component: SupportComponent },
      { path: 'ui-preview', component: UiPreviewComponent, canActivate: [adminGuard] }, // temporary, removed in Task 17
    ],
  },

  { path: '**', redirectTo: '/login' },
];
