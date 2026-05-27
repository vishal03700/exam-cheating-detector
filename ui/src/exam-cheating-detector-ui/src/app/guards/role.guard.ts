import { inject } from '@angular/core';
import { CanActivateFn, Router, ActivatedRouteSnapshot } from '@angular/router';
import { AuthService } from '../services/auth.service';

export const roleGuard: CanActivateFn = (route: ActivatedRouteSnapshot) => {
  const authService = inject(AuthService);
  const router = inject(Router);
  const expectedRole = route.data['role'];
  const userRole = authService.getRole();

  if (userRole === expectedRole) {
    return true;
  }

  if (!authService.isLoggedIn()) {
    authService.clearSession();
    router.navigate(['/login']);
    return false;
  }

  router.navigate(['/unauthorized']);
  return false;
};
