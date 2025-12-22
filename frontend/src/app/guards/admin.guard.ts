import { Injectable, inject } from '@angular/core';
import { Router, CanActivateFn } from '@angular/router';
import { AuthService } from '../services/auth.service';

export const adminGuard: CanActivateFn = (route, state) => {
    const authService = inject(AuthService);
    const router = inject(Router);

    const user = authService.currentUser;
    if (user && user.role === 'Admin') {
        return true;
    }

    // Not admin, redirect to home or login
    return router.createUrlTree(['/home']); // Or /auth, or show 403
};
