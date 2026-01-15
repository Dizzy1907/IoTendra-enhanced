import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpClientModule } from '@angular/common/http';
import { Router } from '@angular/router';
import { AuthService, LoginRequest, User } from './services/auth.service';

@Component({
  selector: 'app-auth',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, HttpClientModule],
  template: `
    <div class="auth-wrapper">
      <div class="video-bg">
         <video autoplay [muted]="true" loop playsinline>
            <source src="/assets/login-bg.mp4" type="video/mp4">
         </video>
         <div class="overlay"></div>
      </div>

      <div class="auth-container fade-in">
        
        <!-- TABS -->
        <div class="tabs">
            <button [class.active]="mode === 'login'" (click)="switchMode('login')">Sign In</button>
            <button [class.active]="mode === 'activate'" (click)="switchMode('activate')">Activate Account</button>
        </div>

        <h2 *ngIf="mode === 'login'">Welcome Back</h2>
        <h2 *ngIf="mode === 'activate'">Account Activation</h2>
        <h2 *ngIf="mode === 'setPassword'">Set Password</h2>

        <div *ngIf="mode === 'activate'" class="hint-box">
           <span class="icon">✨</span>
           <p>Use your <strong>Activation Code</strong> from the admin to activate your account and set your password.</p>
        </div>

        <form [formGroup]="form" (ngSubmit)="onSubmit()">
          <!-- ... form fields stay the same ... -->
          <div class="form-group" *ngIf="mode === 'login'">
            <label for="usernameInput">Email or Username</label>
            <input id="usernameInput" type="text" formControlName="userName" placeholder="user@domain.com" />
          </div>

          <div class="form-group" *ngIf="mode === 'activate' && activationStep === 'request-code'">
            <label for="emailInput">Email Address</label>
            <input id="emailInput" type="email" formControlName="email" placeholder="Your registered email address" />
          </div>

          <div class="form-group" *ngIf="mode === 'login'">
            <label for="password">Password</label>
            <input id="password" type="password" formControlName="password" placeholder="••••••••" />
          </div>

          <div class="form-group" *ngIf="mode === 'activate' && activationStep === 'verify-code'">
            <label for="token">Activation Code</label>
            <input id="token" type="text" formControlName="token" placeholder="e.g. 123456" />
          </div>

          <div class="form-group" *ngIf="(mode === 'activate' && activationStep === 'verify-code') || mode === 'setPassword'">
             <label for="newPassword">New Password</label>
             <input id="newPassword" type="password" formControlName="password" placeholder="Choose a strong password" />
          </div>

          <div class="form-group" *ngIf="(mode === 'activate' && activationStep === 'verify-code') || mode === 'setPassword'">
             <label for="confirmPass">Confirm Password</label>
             <input id="confirmPass" type="password" formControlName="confirmPassword" />
          </div>

          <button type="submit" [disabled]="form.invalid || loading">
            <span *ngIf="loading" class="spinner"></span>
            {{ mode === 'login' ? 'Sign In' : (mode === 'activate' ? (activationStep === 'request-code' ? 'Send Activation Code' : 'Activate Account') : 'Save Password') }}
          </button>
        </form>

        <p class="message" *ngIf="message" [class.error]="isError">{{ message }}</p>
      </div>
    </div>
  `,
  styles: [`
    .auth-wrapper { position: relative; width: 100vw; height: 100vh; display: flex; justify-content: center; align-items: center; overflow: hidden; background: #020617; }
    .video-bg { position: absolute; top:0; left:0; width:100%; height:100%; z-index:0; }
    .video-bg video { width: 100%; height: 100%; object-fit: cover; opacity: 0.6; }
    .video-bg .overlay { position: absolute; top:0; left:0; width:100%; height:100%; background: radial-gradient(circle at center, rgba(15, 23, 42, 0.4) 0%, rgba(2, 6, 23, 0.9) 100%); backdrop-filter: blur(4px); }

    .auth-container {
      position: relative; z-index: 10;
      width: 100%; max-width: 440px; padding: 48px; border-radius: 32px;
      box-shadow: 0 25px 80px rgba(0,0,0,0.8), 0 0 40px rgba(59, 130, 246, 0.1); 
      font-family: 'Outfit', sans-serif;
      background: rgba(15, 23, 42, 0.4); color: #fff; 
      border: 1px solid rgba(255,255,255,0.1);
      backdrop-filter: blur(30px);
      transition: transform 0.4s ease;
    }
    
    .tabs { display: flex; gap: 24px; margin-bottom: 40px; justify-content: center; border-bottom: 1px solid rgba(255,255,255,0.05); padding-bottom: 20px; }
    .tabs button {
        background: none; border: none; color: rgba(148, 163, 184, 0.6); 
        font-size: 1.1rem; font-weight: 600; cursor: pointer; transition: all 0.3s;
        position: relative;
    }
    .tabs button.active { color: #ffffff; }
    .tabs button.active::after {
        content: ''; position: absolute; bottom: -21px; left: 0; width: 100%; height: 3px; 
        background: linear-gradient(90deg, #3b82f6, #60a5fa); border-radius: 3px;
        box-shadow: 0 0 15px rgba(59, 130, 246, 0.6);
    }
    .tabs button:hover { color: #fff; }

    h2 { text-align: center; color: #fff; margin-bottom: 32px; font-weight: 800; letter-spacing: -0.5px; font-size: 2.2rem; }
    
    .hint-box { 
        background: rgba(59, 130, 246, 0.05); 
        border: 1px solid rgba(59, 130, 246, 0.2); 
        padding: 16px; border-radius: 16px; margin-bottom: 30px; 
        display: flex; gap: 12px; align-items: center; 
    }
    .hint-box p { margin: 0; font-size: 0.9rem; color: #94a3b8; line-height: 1.4; }
    .hint-box .icon { font-size: 1.2rem; }

    .form-group { margin-bottom: 24px; display: flex; flex-direction: column; }
    label { margin-bottom: 10px; font-size: 0.85rem; color: rgba(148, 163, 184, 0.8); font-weight: 600; text-transform: uppercase; letter-spacing: 1px; }
    input {
      padding: 14px 18px; border-radius: 14px; border: 1px solid rgba(255,255,255,0.08);
      background: rgba(2, 6, 23, 0.4); color: #fff; outline: none; transition: all 0.3s; 
      font-size: 1rem; backdrop-filter: blur(5px);
    }
    input:focus { 
        border-color: rgba(59, 130, 246, 0.5); 
        box-shadow: 0 0 20px rgba(59, 130, 246, 0.15); 
        background: rgba(15, 23, 42, 0.6); 
    }
    input::placeholder { color: rgba(148, 163, 184, 0.4); }
    
    button[type="submit"] {
      width: 100%; padding: 16px; margin-top: 24px; font-size: 1.15rem; cursor: pointer;
      background: linear-gradient(135deg, #2563eb 0%, #1e40af 100%); 
      color: #fff; border: none; border-radius: 16px; font-weight: 700; transition: all 0.3s;
      box-shadow: 0 8px 24px rgba(37, 99, 235, 0.3);
      letter-spacing: 0.5px;
    }
    button[type="submit"]:hover { 
        transform: translateY(-2px); 
        box-shadow: 0 12px 30px rgba(37, 99, 235, 0.5); 
        background: linear-gradient(135deg, #3b82f6 0%, #2563eb 100%);
    }
    button[type="submit"]:active { transform: translateY(0); }
    button[type="submit"]:disabled { opacity: 0.5; transform: none; cursor: not-allowed; }
    
    .message { margin-top: 24px; text-align: center; font-size: 0.95rem; color: #4ade80; background: rgba(74, 222, 128, 0.05); border: 1px solid rgba(74, 222, 128, 0.1); padding: 12px; border-radius: 12px; }
    .message.error { color: #f87171; background: rgba(248, 113, 113, 0.05); border-color: rgba(248, 113, 113, 0.1); }

    .fade-in { animation: fadeIn 1s cubic-bezier(0.16, 1, 0.3, 1); }
    @keyframes fadeIn { from { opacity: 0; transform: translateY(30px); } to { opacity: 1; transform: translateY(0); } }

    .spinner {
      display: inline-block; width: 20px; height: 20px; border: 3px solid rgba(255,255,255,.3); border-radius: 50%; border-top-color: #fff; animation: spin 1s ease-in-out infinite; margin-right: 10px; vertical-align: middle;
    }
    @keyframes spin { to { transform: rotate(360deg); } }
  `]
})
export class AuthComponent {
  mode: 'login' | 'activate' | 'setPassword' = 'login';
  activationStep: 'request-code' | 'verify-code' = 'request-code';

  form: FormGroup;
  loading = false;
  message = '';
  isError = false;

  tempEmailForActivation = '';

  constructor(private fb: FormBuilder, private authService: AuthService, private router: Router) {
    this.form = this.fb.group({
      userName: [''],
      email: [''],
      password: [''],
      token: [''],
      confirmPassword: ['']
    });
  }

  switchMode(mode: 'login' | 'activate'): void {
    this.mode = mode;
    this.message = '';
    this.isError = false;
    this.activationStep = 'request-code';
    this.form.reset();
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
          this.handleError({ error: { message: 'Please enter your email address.' } });
          return;
        }

        this.authService.initiateActivation({ username: '', email: email }).subscribe({
          next: (res) => {
            this.loading = false;
            this.message = 'Activation code sent to your email. Check your inbox!';
            this.activationStep = 'verify-code';
            this.tempEmailForActivation = email;
          },
          error: (err) => this.handleError(err)
        });
      }
      else {
        // STEP 2: Verify Code & Set Password
        if (!password || !confirmPassword || !token) {
          this.handleError({ error: { message: 'Please fill in all fields.' } });
          return;
        }
        if (password !== confirmPassword) {
          this.handleError({ error: { message: 'Passwords do not match.' } });
          return;
        }

        this.authService.completeActivation({
          username: '',
          email: this.tempEmailForActivation,
          code: token,
          newPassword: password
        }).subscribe({
          next: (res) => {
            this.loading = false;
            this.message = 'Account activated successfully! You can now sign in.';
            setTimeout(() => {
              this.switchMode('login');
            }, 2000);
          },
          error: (err) => this.handleError(err)
        });
      }
    }
    else if (this.mode === 'login') {
      if (!userName || !password) {
        this.handleError({ error: { message: 'Please enter email and password.' } });
        return;
      }

      const payload: LoginRequest = { username: userName, password: password || '' };
      this.authService.login(payload).subscribe({
        next: (res: any) => {
          this.loading = false;
          this.message = 'Login successful. Redirecting...';

          const user = this.authService.currentUser;
          const role = user?.role || 'User';
          const formattedRole = role.charAt(0).toUpperCase() + role.slice(1).toLowerCase();

          setTimeout(() => this.router.navigate(['/', formattedRole, 'home']), 1500);
        },
        error: (err) => this.handleError(err)
      });
    }
  }

  handleError(err: any) {
    this.loading = false;
    this.isError = true;
    this.message = err?.error?.message ?? 'An error occurred.';
    console.error(err);
  }
}
