import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./pages/transaction-list').then((m) => m.TransactionList),
  },
  {
    path: 'new',
    loadComponent: () => import('./pages/transaction-form').then((m) => m.TransactionForm),
  },
  {
    path: ':id/edit',
    loadComponent: () => import('./pages/transaction-form').then((m) => m.TransactionForm),
  },
];
