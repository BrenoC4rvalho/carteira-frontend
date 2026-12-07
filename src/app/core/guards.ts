import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { SessionService } from './session.service';

export const authGuard: CanActivateFn = () => {
  const session = inject(SessionService);
  return session.signedOut() ? inject(Router).createUrlTree(['/login']) : true;
};

export const guestGuard: CanActivateFn = () => {
  const session = inject(SessionService);
  return session.signedOut() ? true : inject(Router).createUrlTree(['/visao-geral']);
};
