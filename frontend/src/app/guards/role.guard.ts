import { inject } from '@angular/core';
import { Router, CanActivateFn } from '@angular/router';
import { AuthService } from '../services/auth.service';

/**
 * RoleGuard: Ensures URL role matches user's actual role
 * If mismatch, redirects to correct role-based URL  
 */
export const roleGuard: CanActivateFn = (route, state) => {
    const authService = inject(AuthService);
    const router = inject(Router);

    const user = authService.currentUser;

    if (!user) {
        router.navigate(['/login']);
        return false;
    }

    // Get role from URL (first segment after /)
    const urlRole = route.paramMap.get('role');

    // Get user's actual role (capitalize first letter)
    const actualRole = user.role.charAt(0).toUpperCase() + user.role.slice(1).toLowerCase();

    // If URL role doesn't match actual role, redirect to correct role path
    if (urlRole && urlRole !== actualRole) {
        const currentPath = state.url.split('/').slice(2).join('/'); // Get path after /{role}/
        router.navigate(['/', actualRole, currentPath || 'home']);
        return false;
    }

    return true;
};
