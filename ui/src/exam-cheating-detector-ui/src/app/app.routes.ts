import { Routes } from '@angular/router';
import { authGuard } from './guards/auth.guard';
import { roleGuard } from './guards/role.guard';

export const routes: Routes = [
  { path: '', redirectTo: 'login', pathMatch: 'full' },
  {
    path: 'login',
    loadComponent: () => import('./pages/login/login.component').then((m) => m.LoginComponent)
  },
  {
    path: 'signup-student',
    loadComponent: () => import('./pages/signup-student/signup-student').then((m) => m.SignupStudent)
  },
  {
    path: 'signup-admin',
    loadComponent: () => import('./pages/signup-admin/signup-admin').then((m) => m.SignupAdmin)
  },
  {
    path: 'student',
    canActivate: [authGuard, roleGuard],
    data: { role: 'Student' },
    children: [
      {
        path: 'exam',
        loadComponent: () => import('./pages/student/exam.component').then((m) => m.StudentExamComponent)
      },
      { path: '', redirectTo: 'exam', pathMatch: 'full' }
    ]
  },
  {
    path: 'admin',
    canActivate: [authGuard, roleGuard],
    data: { role: 'Admin' },
    children: [
      {
        path: 'dashboard',
        loadComponent: () => import('./pages/admin/dashboard.component').then((m) => m.AdminDashboardComponent)
      },
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' }
    ]
  },
  {
    path: 'unauthorized',
    loadComponent: () => import('./pages/unauthorized/unauthorized.component').then((m) => m.UnauthorizedComponent)
  },
  { path: '**', redirectTo: 'login' }
];
