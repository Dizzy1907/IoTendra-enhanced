import { Routes } from '@angular/router';
import { AuthComponent } from './auth.component';
import { AuthGuard } from './guards/auth.guard';
import { adminGuard } from './guards/admin.guard';
import { roleGuard } from './guards/role.guard';
import { HomeComponent } from './home/home.component';
import { SmartHomeTourComponent } from './smart-home/smart-home-tour.component';
import { SecurityComponent } from './security/security.component';
import { ScenesComponent } from './scenes/scenes.component';
import { ProfileComponent } from './profile/profile.component';
import { LandingComponent } from './landing/landing.component';
import { SubAccountManagementComponent } from './sub-account-management/sub-account-management.component';
import { DeviceManagementComponent } from './device-management/device-management.component';
import { RoleManagementComponent } from './role-management/role-management.component';
import { RoleLayoutComponent } from './layouts/role-layout/role-layout.component';
import { RulesComponent } from './smart-home/rules/rules.component';
import { SupportComponent } from './support/support.component';
import { ActivityLogsComponent } from './activity-logs/activity-logs.component';
import { UiPreviewComponent } from './ui-preview/ui-preview.component';

export const routes: Routes = [
  { path: '', component: LandingComponent },
  { path: 'login', component: AuthComponent },
  { path: 'activations/:token', component: AuthComponent },

  // Role-based parent route
  {
    path: ':role',
    component: RoleLayoutComponent,
    canActivate: [AuthGuard, roleGuard],
    children: [
      { path: '', redirectTo: 'home', pathMatch: 'full' },
      { path: 'home', component: HomeComponent },
      { path: 'tour', component: SmartHomeTourComponent },
      { path: 'scenes', component: ScenesComponent },
      { path: 'profile', component: ProfileComponent },
      { path: 'security', component: SecurityComponent, canActivate: [adminGuard] },
      { path: 'devices', component: DeviceManagementComponent, canActivate: [adminGuard] },
      { path: 'roles', component: RoleManagementComponent, canActivate: [adminGuard] },
      { path: 'sub-accounts', component: SubAccountManagementComponent, canActivate: [adminGuard] },
      { path: 'rules', component: RulesComponent, canActivate: [adminGuard] }, // Added Rules Route
      { path: 'logs', component: ActivityLogsComponent, canActivate: [adminGuard] }, // Added Logs Route
      { path: 'support', component: SupportComponent },
      { path: 'ui-preview', component: UiPreviewComponent, canActivate: [adminGuard] }, // temporary, removed in Task 17
    ]
  },

  { path: '**', redirectTo: '/login' }
];
