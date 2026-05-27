export type UserRole = 'Student' | 'Admin';

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  token: string;
  role: UserRole;
  fullName: string;
  userId: number;
}

export interface SignupRequest {
  fullName: string;
  email: string;
  password: string;
}

export interface RegisterRequest extends SignupRequest {
  role: UserRole;
}

export interface AuthSession {
  token: string;
  role: UserRole;
  fullName: string;
  userId: number;
}
