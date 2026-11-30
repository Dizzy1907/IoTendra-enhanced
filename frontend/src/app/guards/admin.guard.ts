import { Injectable, inject } from '@angular/core';
import { Router, CanActivateFn } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { roleSegment } from '../shell/nav-items';

/**
 * Admin Guard - Protects routes that require Admin role ONLY
 * Used for system administration, role management, and security settings
 */
export const adminGuard: CanActivateFn = (route, state) => {
    const authService = inject(AuthService);
    const router = inject(Router);

    const user = authService.currentUser;

    // SECURITY: Only Admin role can access admin routes
    if (user && user.role === 'Admin') {
        return true;
    }

    // Non-admins go to their own home; signed-out users to login.
    return user ? router.createUrlTree(['/', roleSegment(user.role), 'home']) : router.createUrlTree(['/login']);
};
