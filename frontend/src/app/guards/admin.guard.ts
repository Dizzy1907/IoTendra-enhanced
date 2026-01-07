import { Injectable, inject } from '@angular/core';
import { Router, CanActivateFn } from '@angular/router';
import { AuthService } from '../services/auth.service';

export const adminGuard: CanActivateFn = (route, state) => {
    const authService = inject(AuthService);
    const router = inject(Router);

    const user = authService.currentUser;
    const allowedRoles = ['Admin', 'HomeOwner'];
    
    if (user && allowedRoles.includes(user.role)) {
        return true;
    }

    return router.createUrlTree(['/home']);
};
