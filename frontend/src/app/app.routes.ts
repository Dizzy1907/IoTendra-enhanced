import { Routes } from '@angular/router';
import { AuthComponent } from './auth.component';
import { AuthGuard } from './guards/auth.guard';
import { adminGuard } from './guards/admin.guard';
import { roleGuard } from './guards/role.guard';
import { guestGuard } from './guards/guest.guard';
import { ShellComponent } from './shell/shell.component';
import { HomeComponent } from './home/home.component';
import { SecurityComponent } from './security/security.component';
import { ScenesComponent } from './scenes/scenes.component';
import { ProfileComponent } from './profile/profile.component';
import { SubAccountManagementComponent } from './sub-account-management/sub-account-management.component';
import { DeviceManagementComponent } from './device-management/device-management.component';
import { RulesComponent } from './smart-home/rules/rules.component';
import { SupportComponent } from './support/support.component';
import { ActivityLogsComponent } from './activity-logs/activity-logs.component';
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
      { path: 'activity', component: ActivityLogsComponent, canActivate: [adminGuard] },
      { path: 'logs', redirectTo: 'activity', pathMatch: 'full' },
      {
        path: 'settings',
        canActivate: [adminGuard],
        children: [
          { path: '', redirectTo: 'devices', pathMatch: 'full' },
          { path: 'devices', component: DeviceManagementComponent },
          { path: 'rooms', component: SubAccountManagementComponent },
          { path: 'users', component: SecurityComponent },
          { path: 'contacts', component: SecurityComponent },
        ],
      },
      { path: 'profile', component: ProfileComponent },
      { path: 'support', component: SupportComponent },
      { path: 'ui-preview', component: UiPreviewComponent, canActivate: [adminGuard] }, // temporary, removed in Task 17
    ],
  },

  { path: '**', redirectTo: '/login' },
];
