import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { roleSegment } from '../shell/nav-items';

/** For the login page: signed-in users go to their home instead (`/`, `**` and `/login` all end here). */
export const guestGuard: CanActivateFn = () => {
  const user = inject(AuthService).currentUser;
  return user ? inject(Router).createUrlTree(['/', roleSegment(user.role), 'home']) : true;
};
