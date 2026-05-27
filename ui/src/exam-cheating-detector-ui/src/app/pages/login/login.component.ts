import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { ThemeService } from '../../services/theme.service';
import { ToastService } from '../../services/toast.service';
import { LoginRequest } from '../../models/auth.model';
import { getApiErrorMessage } from '../../utils/api-error';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './login.component.html',
  styleUrl: './login.component.scss'
})
export class LoginComponent {
  private authService = inject(AuthService);
  private router = inject(Router);
  private fb = inject(FormBuilder);
  themeService = inject(ThemeService);
  private toastService = inject(ToastService);

  form: FormGroup;
  loading = signal(false);
  errorMessage = signal('');

  constructor() {
    this.form = this.fb.group({
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required]]
    });

    const session = this.authService.getSession();
    if (session) {
      this.router.navigate([this.authService.redirectPathForRole(session.role)]);
    }
  }

  onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.loading.set(true);
    this.errorMessage.set('');

    const request: LoginRequest = this.form.value;

    this.authService.login(request).subscribe({
      next: (response) => {
        this.loading.set(false);
        this.toastService.success('Signed in', `Welcome back, ${response.fullName}.`);
        this.router.navigate([this.authService.redirectPathForRole(response.role)]);
      },
      error: (err) => {
        this.loading.set(false);
        this.errorMessage.set(getApiErrorMessage(err, 'Invalid email or password.'));
      }
    });
  }

  fieldError(field: 'email' | 'password'): string {
    const control = this.form.get(field);
    if (!control || !control.touched || control.valid) {
      return '';
    }

    if (control.hasError('required')) {
      return field === 'email' ? 'Email is required.' : 'Password is required.';
    }

    if (control.hasError('email')) {
      return 'Enter a valid email address.';
    }

    return 'Please check this field.';
  }
}
