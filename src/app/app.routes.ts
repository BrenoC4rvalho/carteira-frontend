import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/guards';
import { ShellComponent } from './layout/shell.component';

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/auth.component').then((m) => m.AuthComponent),
  },
  {
    path: 'cadastro',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/auth.component').then((m) => m.AuthComponent),
  },
  {
    path: '',
    component: ShellComponent,
    canActivate: [authGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'movimentacoes' },
      {
        path: 'movimentacoes',
        title: 'Movimentações · Órbita',
        loadComponent: () => import('./features/transactions/transactions.page').then((m) => m.TransactionsPage),
      },
      {
        path: 'contas',
        title: 'Contas bancárias · Órbita',
        loadComponent: () => import('./features/accounts/accounts.page').then((m) => m.AccountsPage),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
