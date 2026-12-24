import { Routes } from '@angular/router';

// O título de cada rota vira o título da aba, que o leitor de tela anuncia ao trocar de página.
export const routes: Routes = [
  {
    path: '',
    title: 'Transações | Finance Portal',
    loadComponent: () => import('./pages/transaction-list').then((m) => m.TransactionList),
  },
  {
    path: 'new',
    title: 'Nova transação | Finance Portal',
    loadComponent: () => import('./pages/transaction-form').then((m) => m.TransactionForm),
  },
  {
    path: ':id/edit',
    title: 'Editar transação | Finance Portal',
    loadComponent: () => import('./pages/transaction-form').then((m) => m.TransactionForm),
  },
];
