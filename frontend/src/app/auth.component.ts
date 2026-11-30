import { Component, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { HttpClientModule } from '@angular/common/http';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService, LoginRequest } from './services/auth.service';
import { FieldComponent } from './ui/field.component';
import { ButtonComponent } from './ui/button.component';
import { IconComponent } from './ui/icon.component';

@Component({
  selector: 'app-auth',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, HttpClientModule, FieldComponent, ButtonComponent, IconComponent],
  template: `
    <main class="auth">
      <section class="column" aria-labelledby="auth-title">
        <p class="product">IoTendra</p>
        <h1 id="auth-title">{{ mode === 'login' ? 'Sign in' : (activationStep === 'request-code' ? 'Activate your account' : 'Set your password') }}</h1>
        <p class="lead" *ngIf="mode === 'activate' && activationStep === 'request-code'">
          Enter the email your admin used for you. We will send you an activation code.
        </p>
        <p class="lead" *ngIf="mode === 'activate' && activationStep === 'verify-code'">
          {{ fromLink ? 'Enter your email and choose a password.' : 'Enter the code from your email and choose a password.' }}
        </p>

        <form [formGroup]="form" (ngSubmit)="onSubmit()" novalidate>
          <ui-field label="Username" *ngIf="mode === 'login'">
            <input id="usernameInput" type="text" formControlName="userName" autocomplete="username" autocapitalize="none" spellcheck="false" />
          </ui-field>

          <ui-field label="Email address" *ngIf="mode === 'activate' && (activationStep === 'request-code' || fromLink)">
            <input id="emailInput" type="email" formControlName="email" autocomplete="email" />
          </ui-field>

          <ui-field label="Password" *ngIf="mode === 'login'">
            <input id="password" type="password" formControlName="password" autocomplete="current-password" />
          </ui-field>

          <ui-field label="Activation code" *ngIf="mode === 'activate' && activationStep === 'verify-code' && !fromLink">
            <input id="token" type="text" formControlName="token" inputmode="numeric" autocomplete="one-time-code" />
          </ui-field>

          <ui-field label="New password" *ngIf="mode === 'activate' && activationStep === 'verify-code'">
            <input id="newPassword" type="password" formControlName="password" autocomplete="new-password" />
          </ui-field>

          <ui-field label="Confirm new password" *ngIf="mode === 'activate' && activationStep === 'verify-code'">
            <input id="confirmPass" type="password" formControlName="confirmPassword" autocomplete="new-password" />
          </ui-field>

          <p class="message" *ngIf="message" [class.error]="isError" [attr.role]="isError ? 'alert' : 'status'">
            <ui-icon [name]="isError ? 'warning' : 'check'" [size]="16" />
            <span>{{ message }}</span>
          </p>

          <button ui-button variant="primary" type="submit" class="submit" [disabled]="loading">
            {{ loading ? 'Please wait' : (mode === 'login' ? 'Sign in' : (activationStep === 'request-code' ? 'Send activation code' : 'Activate account')) }}
          </button>
        </form>

        <p class="switch">
          <ng-container *ngIf="mode === 'login'">First time here?
            <button type="button" class="link" (click)="switchMode('activate')">Activate your account</button></ng-container>
          <ng-container *ngIf="mode !== 'login'">Already activated?
            <button type="button" class="link" (click)="switchMode('login')">Back to sign in</button></ng-container>
        </p>
      </section>
    </main>
  `,
  styles: [`
    :host { display: block; }
    .auth { min-height: 100vh; min-height: 100dvh; display: flex; justify-content: center; align-items: flex-start; padding: 12vh 16px 48px; background: var(--bg); color: var(--ink); font-family: var(--font); }
    .column { width: 100%; max-width: 360px; }
    .product { margin: 0 0 32px; font-size: var(--text-md); font-weight: var(--weight-semibold); color: var(--ink); }
    h1 { margin: 0 0 8px; font-size: var(--text-xl); font-weight: var(--weight-semibold); line-height: 1.2; }
    .lead { margin: 0 0 8px; font-size: var(--text-sm); color: var(--muted); line-height: 1.5; }
    form { display: flex; flex-direction: column; gap: 16px; margin-top: 24px; }
    .message { display: flex; gap: 8px; align-items: flex-start; margin: 0; padding: 10px 12px; border-radius: var(--radius-control); border: 1px solid var(--ok); background: var(--ok-tint); color: var(--ok-ink); font-size: var(--text-sm); font-weight: var(--weight-medium); }
    .message ui-icon { flex: none; margin-top: 1px; }
    .message.error { border-color: var(--alert); background: var(--alert-tint); color: var(--alert-ink); }
    .submit { width: 100%; min-height: 44px; margin-top: 4px; }
    .switch { margin: 24px 0 0; font-size: var(--text-sm); color: var(--muted); }
    .link { background: none; border: 0; padding: 4px 0; font: inherit; font-weight: var(--weight-medium); color: var(--ink); text-decoration: underline; text-underline-offset: 3px; cursor: pointer; }
    .link:hover { text-decoration-thickness: 2px; }
  `]
})
export class AuthComponent implements OnDestroy {
  mode: 'login' | 'activate' = 'login';
  activationStep: 'request-code' | 'verify-code' = 'request-code';

  form: FormGroup;
  loading = false;
  message = '';
  isError = false;

  tempEmailForActivation = '';
  fromLink = false;
  private linkToken = '';
  private redirectTimer?: ReturnType<typeof setTimeout>;

  constructor(private fb: FormBuilder, private authService: AuthService, private router: Router, private route: ActivatedRoute) {
    this.form = this.fb.group({
      userName: [''],
      email: [''],
      password: [''],
      token: [''],
      confirmPassword: ['']
    });

    // /activations/:token opens the activation flow with the code already filled in.
    const token = this.route.snapshot.paramMap.get('token');
    if (token) {
      this.mode = 'activate';
      this.activationStep = 'verify-code';
      this.fromLink = true;
      this.linkToken = token;
      this.form.patchValue({ token });
    }
  }

  switchMode(mode: 'login' | 'activate'): void {
    this.mode = mode;
    this.message = '';
    this.isError = false;
    // Keep the code from an activation link when coming back to the activation form.
    this.fromLink = mode === 'activate' && !!this.linkToken;
    this.activationStep = this.fromLink ? 'verify-code' : 'request-code';
    this.form.reset();
    if (this.fromLink) this.form.patchValue({ token: this.linkToken });
  }

  onSubmit(): void {
    this.loading = true;
    this.message = '';
    this.isError = false;

    const { userName, email, password, token, confirmPassword } = this.form.value;

    if (this.mode === 'activate') {
      if (this.activationStep === 'request-code') {
        // STEP 1: Request Code - Only email needed
        if (!email) {
          this.handleError({ error: { message: 'Enter your email address.' } });
          return;
        }

        this.authService.initiateActivation({ username: '', email: email }).subscribe({
          next: () => {
            this.loading = false;
            this.message = 'Activation code sent. Check your inbox.';
            this.activationStep = 'verify-code';
            this.tempEmailForActivation = email;
          },
          error: (err) => this.handleError(err)
        });
      }
      else {
        // STEP 2: Verify Code & Set Password
        const activationEmail = this.tempEmailForActivation || email;
        if (!password || !confirmPassword || !token || !activationEmail) {
          this.handleError({ error: { message: this.fromLink ? 'Fill in your email and both password fields.' : 'Fill in the code and both password fields.' } });
          return;
        }
        if (password !== confirmPassword) {
          this.handleError({ error: { message: 'Passwords do not match. Enter the same password twice.' } });
          return;
        }

        this.authService.completeActivation({
          username: '',
          email: activationEmail,
          code: token,
          newPassword: password
        }).subscribe({
          next: () => {
            this.loading = false;
            this.message = 'Account activated. You can now sign in.';
            this.redirectTimer = setTimeout(() => {
              this.switchMode('login');
            }, 2000);
          },
          error: (err) => this.handleError(err)
        });
      }
    }
    else if (this.mode === 'login') {
      if (!userName || !password) {
        this.handleError({ error: { message: 'Enter your username and password.' } });
        return;
      }

      const payload: LoginRequest = { username: userName, password: password || '' };
      this.authService.login(payload).subscribe({
        next: () => {
          this.loading = false;

          const user = this.authService.currentUser;
          const role = user?.role || 'User';
          const formattedRole = role.charAt(0).toUpperCase() + role.slice(1).toLowerCase();

          this.router.navigate(['/', formattedRole, 'home']);
        },
        error: (err) => this.handleError(err)
      });
    }
  }

  handleError(err: any) {
    this.loading = false;
    this.isError = true;
    const local = err?.status === undefined ? err?.error?.message : undefined; // our own validation messages
    const serverMsg: string = err?.error?.message ?? '';
    if (local) {
      this.message = local;
    } else if (this.mode === 'login') {
      this.message = err?.status === 400 || err?.status === 401
        ? 'Wrong username or password'
        : 'Could not sign in. Check your connection and try again.';
    } else if (/expire/i.test(serverMsg)) {
      this.message = 'Code expired. Request a new one.';
    } else if (err?.status === 400 && this.activationStep === 'verify-code') {
      this.message = 'That code does not match. Check it and try again.';
    } else {
      this.message = this.activationStep === 'request-code'
        ? 'Could not send the activation code. Try again.'
        : 'Could not activate your account. Try again.';
    }
    console.error(err);
  }

  ngOnDestroy(): void {
    clearTimeout(this.redirectTimer);
  }
}
