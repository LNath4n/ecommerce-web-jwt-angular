import { inject } from '@angular/core';
import { CanActivateFn } from '@angular/router';
import { AuthService } from '@core/services/auth/auth';

export const clearSessionGuard: CanActivateFn = () => {
  inject(AuthService).clearToken();
  return true;
};
