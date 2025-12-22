import { Routes } from '@angular/router';
import { AuthComponent } from './auth.component';
import { AuthGuard } from './guards/auth.guard';
import { adminGuard } from './guards/admin.guard';
import { HomeComponent } from './home/home.component';
import { SmartHomeTourComponent } from './smart-home/smart-home-tour.component';

import { SecurityComponent } from './security/security.component';
import { ScenesComponent } from './scenes/scenes.component';
import { ProfileComponent } from './profile/profile.component';
import { LandingComponent } from './landing/landing.component';

export const routes: Routes = [
  { path: '', component: LandingComponent }, // Default to Landing
  { path: 'login', component: AuthComponent },
  { path: 'home', component: HomeComponent, canActivate: [AuthGuard] },
  { path: 'tour', component: SmartHomeTourComponent, canActivate: [AuthGuard] },
  { path: 'security', component: SecurityComponent, canActivate: [AuthGuard, adminGuard] },
  { path: 'scenes', component: ScenesComponent, canActivate: [AuthGuard] },
  { path: 'profile', component: ProfileComponent, canActivate: [AuthGuard] },
  { path: '**', redirectTo: '' }
];
