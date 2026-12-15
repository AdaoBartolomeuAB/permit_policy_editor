import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'policy-editor' },
  {
    path: 'policy-editor',
    title: 'Policy Editor',
    loadComponent: () => import('./pages/policy-editor/policy-editor').then((m) => m.PolicyEditor),
  },
  {
    path: 'recursos',
    title: 'Recursos',
    loadComponent: () => import('./pages/recursos/recursos').then((m) => m.Recursos),
  },
  {
    path: 'grupos',
    title: 'Grupos',
    loadComponent: () => import('./pages/grupos/grupos').then((m) => m.Grupos),
  },
  {
    path: 'permissoes',
    title: 'Permissões',
    loadComponent: () => import('./pages/permissoes/permissoes').then((m) => m.Permissoes),
  },
  { path: '**', redirectTo: 'policy-editor' },
];
