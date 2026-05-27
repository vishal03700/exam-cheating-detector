import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { ThemeService } from '../../services/theme.service';
import { ToastService } from '../../services/toast.service';
import { SignupRequest } from '../../models/auth.model';
import { getApiErrorMessage } from '../../utils/api-error';

@Component({
  selector: 'app-signup-student',
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './signup-student.html',
  styleUrl: './signup-student.scss',
})
export class SignupStudent {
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
      fullName: ['', [Validators.required, Validators.minLength(2)]],
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required, Validators.minLength(8)]],
      confirmPassword: ['', [Validators.required]]
    });

    this.form.get('password')?.valueChanges.subscribe(() => this.validatePasswordMatch());
    this.form.get('confirmPassword')?.valueChanges.subscribe(() => this.validatePasswordMatch());
  }

  onSubmit(): void {
    this.validatePasswordMatch();

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.loading.set(true);
    this.errorMessage.set('');

    const request: SignupRequest = {
      fullName: this.form.value.fullName,
      email: this.form.value.email,
      password: this.form.value.password
    };

    this.authService.signupStudent(request).subscribe({
      next: (response) => {
        this.loading.set(false);
        this.toastService.success('Student account created', `Welcome, ${response.fullName}.`);
        this.router.navigate(['/student/exam']);
      },
      error: (err) => {
        this.loading.set(false);
        this.errorMessage.set(getApiErrorMessage(err, 'Registration failed. Email may already be in use.'));
      }
    });
  }

  fieldError(field: 'fullName' | 'email' | 'password' | 'confirmPassword'): string {
    const control = this.form.get(field);
    if (!control || !control.touched || control.valid) {
      return '';
    }

    if (control.hasError('required')) {
      return 'This field is required.';
    }
    if (control.hasError('email')) {
      return 'Enter a valid email address.';
    }
    if (control.hasError('minlength')) {
      return field === 'password' ? 'Password must be at least 8 characters.' : 'Enter at least 2 characters.';
    }
    if (control.hasError('mismatch')) {
      return 'Passwords do not match.';
    }

    return 'Please check this field.';
  }

  private validatePasswordMatch(): void {
    const password = this.form.get('password')?.value;
    const confirmPassword = this.form.get('confirmPassword');

    if (!confirmPassword || !confirmPassword.value) {
      return;
    }

    const errors = { ...(confirmPassword.errors || {}) };
    if (password !== confirmPassword.value) {
      errors['mismatch'] = true;
    } else {
      delete errors['mismatch'];
    }

    confirmPassword.setErrors(Object.keys(errors).length ? errors : null);
  }
}
