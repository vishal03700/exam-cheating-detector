import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { environment } from '../../environments/environment';
import { AuthSession, LoginRequest, LoginResponse, SignupRequest, RegisterRequest, UserRole } from '../models/auth.model';

const TOKEN_KEY = 'auth_token';
const ROLE_KEY = 'user_role';
const USER_ID_KEY = 'user_id';
const FULL_NAME_KEY = 'full_name';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);
  private apiUrl = `${environment.apiUrl}/auth`;

  login(request: LoginRequest): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(`${this.apiUrl}/login`, request).pipe(
      tap((response) => this.saveSession(response))
    );
  }

  signupStudent(request: SignupRequest): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(`${this.apiUrl}/signup/student`, request).pipe(
      tap((response) => this.saveSession(response))
    );
  }

  signupAdmin(request: SignupRequest): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(`${this.apiUrl}/signup/admin`, request).pipe(
      tap((response) => this.saveSession(response))
    );
  }

  register(request: RegisterRequest): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(`${this.apiUrl}/signup`, request).pipe(
      tap((response) => this.saveSession(response))
    );
  }

  logout(): void {
    this.clearSession();
    this.router.navigate(['/login']);
  }

  clearSession(): void {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(ROLE_KEY);
    localStorage.removeItem(USER_ID_KEY);
    localStorage.removeItem(FULL_NAME_KEY);
  }

  getToken(): string | null {
    return localStorage.getItem(TOKEN_KEY);
  }

  getRole(): UserRole | null {
    const role = localStorage.getItem(ROLE_KEY);
    return role === 'Admin' || role === 'Student' ? role : null;
  }

  getUserId(): number {
    const id = localStorage.getItem(USER_ID_KEY);
    return id ? parseInt(id, 10) : 0;
  }

  getFullName(): string {
    return localStorage.getItem(FULL_NAME_KEY) || '';
  }

  getSession(): AuthSession | null {
    const token = this.getToken();
    const role = this.getRole();
    const userId = this.getUserId();
    const fullName = this.getFullName();

    if (!token || !role || !userId || this.isTokenExpired(token)) {
      return null;
    }

    return { token, role, userId, fullName };
  }

  isLoggedIn(): boolean {
    const token = this.getToken();
    return !!token && !this.isTokenExpired(token);
  }

  isStudent(): boolean {
    return this.getRole() === 'Student';
  }

  isAdmin(): boolean {
    return this.getRole() === 'Admin';
  }

  redirectPathForRole(role: UserRole): string {
    return role === 'Admin' ? '/admin/dashboard' : '/student/exam';
  }

  private saveSession(response: LoginResponse): void {
    localStorage.setItem(TOKEN_KEY, response.token);
    localStorage.setItem(ROLE_KEY, response.role);
    localStorage.setItem(USER_ID_KEY, response.userId.toString());
    localStorage.setItem(FULL_NAME_KEY, response.fullName);
  }

  private isTokenExpired(token: string): boolean {
    try {
      const payload = JSON.parse(atob(token.split('.')[1] || '')) as { exp?: number };
      return typeof payload.exp !== 'number' || Date.now() >= payload.exp * 1000;
    } catch {
      return true;
    }
  }
}
