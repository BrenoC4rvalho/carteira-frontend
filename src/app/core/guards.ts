import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { DemoModeService } from './demo-mode.service';
import { SessionService } from './session.service';

export const authGuard: CanActivateFn = async () => {
  const session = inject(SessionService);
  const demo = inject(DemoModeService);
  const router = inject(Router);
  if (demo.isDemo()) {
    return session.signedOut() ? router.createUrlTree(['/login']) : true;
  }
  const ok = await session.bootstrap();
  return ok ? true : router.createUrlTree(['/login']);
};

export const guestGuard: CanActivateFn = async () => {
  const session = inject(SessionService);
  const demo = inject(DemoModeService);
  const router = inject(Router);
  if (demo.isDemo()) {
    return session.signedOut() ? true : router.createUrlTree(['/visao-geral']);
  }
  const ok = await session.bootstrap();
  return ok ? router.createUrlTree(['/visao-geral']) : true;
};
