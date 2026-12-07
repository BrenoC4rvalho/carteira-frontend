import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/guards';
import { ShellComponent } from './layout/shell.component';

export const routes: Routes = [
  {
    path: 'login',
    title: 'Entrar · Órbita',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/auth.component').then((m) => m.AuthComponent),
  },
  {
    path: 'cadastro',
    title: 'Criar conta · Órbita',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/auth.component').then((m) => m.AuthComponent),
  },
  {
    path: '',
    component: ShellComponent,
    canActivate: [authGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'visao-geral' },
      {
        path: 'visao-geral',
        title: 'Visão geral · Órbita',
        loadComponent: () => import('./features/dashboard/dashboard.page').then((m) => m.DashboardPage),
      },
      {
        path: 'movimentacoes',
        title: 'Movimentações · Órbita',
        loadComponent: () => import('./features/transactions/transactions.page').then((m) => m.TransactionsPage),
      },
      {
        path: 'cartoes',
        title: 'Cartões de crédito · Órbita',
        loadComponent: () => import('./features/cards/cards.page').then((m) => m.CardsPage),
      },
      {
        path: 'cartoes/:id',
        title: 'Fatura · Órbita',
        loadComponent: () => import('./features/cards/card-detail.page').then((m) => m.CardDetailPage),
      },
      {
        path: 'contas',
        title: 'Contas bancárias · Órbita',
        loadComponent: () => import('./features/accounts/accounts.page').then((m) => m.AccountsPage),
      },
      {
        path: 'configuracoes',
        title: 'Configurações · Órbita',
        loadComponent: () => import('./features/settings/settings.page').then((m) => m.SettingsPage),
      },
      {
        path: 'perfil',
        title: 'Meu perfil · Órbita',
        loadComponent: () => import('./features/profile/profile.page').then((m) => m.ProfilePage),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
