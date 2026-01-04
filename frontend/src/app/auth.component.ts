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
            <button [class.active]="mode === 'login'" (click)="switchMode('login')">Giriş Yap</button>
            <button [class.active]="mode === 'activate'" (click)="switchMode('activate')">Hesabı Etkinleştir</button>
        </div>

        <h2 *ngIf="mode === 'login'">Hoş Geldiniz</h2>
        <h2 *ngIf="mode === 'activate'">Hesap Aktivasyonu</h2>
        <h2 *ngIf="mode === 'setPassword'">Şifre Belirle</h2>

        <div *ngIf="mode === 'login'" class="hint-box">
           <span class="icon">ℹ️</span>
           <p>Lütfen e-posta adresiniz ve şifreniz ile giriş yapın.</p>
           <p><strong>Test Girişi:</strong> admin&#64;iotendra.com / 123456</p>
        </div>

        <div *ngIf="mode === 'activate'" class="hint-box">
           <span class="icon">✨</span>
           <p>Yöneticinizden aldığınız <strong>Aktivasyon Kodu</strong> ile hesabınızı etkinleştirin ve şifrenizi belirleyin.</p>
        </div>

        <form [formGroup]="form" (ngSubmit)="onSubmit()">

          <!-- Common Username Field -->
          <div class="form-group">
            <label for="usernameInput">{{ mode === 'activate' ? 'Kullanıcı Adı' : 'E-posta veya Kullanıcı Adı' }}</label>
            <input id="usernameInput" type="text" formControlName="userName" [placeholder]="mode === 'activate' ? 'Yönetici tarafından verilen kullanıcı adı' : 'user@domain.com'" />
          </div>

          <!-- Activate Step 1: Email -->
          <div class="form-group" *ngIf="mode === 'activate' && activationStep === 'request-code'">
            <label for="emailInput">E-posta Adresi</label>
            <input id="emailInput" type="email" formControlName="email" placeholder="Kayıtlı e-posta adresiniz" />
          </div>

          <!-- Login Specific -->
          <div class="form-group" *ngIf="mode === 'login'">
            <label for="password">Şifre</label>
            <input id="password" type="password" formControlName="password" />
          </div>

          <!-- Activate Step 2: Code & Password -->
          <div class="form-group" *ngIf="mode === 'activate' && activationStep === 'verify-code'">
            <label for="token">Aktivasyon Kodu</label>
            <input id="token" type="text" formControlName="token" placeholder="Örn: 123456" />
          </div>

          <div class="form-group" *ngIf="(mode === 'activate' && activationStep === 'verify-code') || mode === 'setPassword'">
             <label for="newPassword">Yeni Şifre</label>
             <input id="newPassword" type="password" formControlName="password" placeholder="Güçlü bir şifre belirleyin" />
          </div>

          <div class="form-group" *ngIf="(mode === 'activate' && activationStep === 'verify-code') || mode === 'setPassword'">
             <label for="confirmPass">Şifre Tekrar</label>
             <input id="confirmPass" type="password" formControlName="confirmPassword" />
          </div>

          <button type="submit" [disabled]="form.invalid || loading">
            <span *ngIf="loading" class="spinner"></span>
            {{ mode === 'login' ? 'Giriş Yap' : (mode === 'activate' ? (activationStep === 'request-code' ? 'Aktivasyon Kodu Gönder' : 'Hesabı Etkinleştir') : 'Şifreyi Kaydet') }}
          </button>
        </form>

        <p class="message" *ngIf="message" [class.error]="isError">{{ message }}</p>
      </div>
    </div>
  `,
  styles: [`
    .auth-wrapper { position: relative; width: 100vw; height: 100vh; display: flex; justify-content: center; align-items: center; overflow: hidden; background: #000; }
    .video-bg { position: absolute; top:0; left:0; width:100%; height:100%; z-index:0; }
    .video-bg video { width: 100%; height: 100%; object-fit: cover; }
    .video-bg .overlay { position: absolute; top:0; left:0; width:100%; height:100%; background: rgba(5, 10, 20, 0.75); backdrop-filter: blur(3px); }

    .auth-container {
      position: relative; z-index: 10;
      width: 100%; max-width: 450px; padding: 40px; border-radius: 20px;
      box-shadow: 0 20px 50px rgba(0,0,0,0.6); font-family: 'Outfit', sans-serif;
      background: rgba(15, 23, 42, 0.85); color: #fff; border: 1px solid rgba(255,255,255,0.08);
      backdrop-filter: blur(20px);
    }
    
    .tabs { display: flex; gap: 10px; margin-bottom: 30px; border-bottom: 2px solid rgba(255,255,255,0.1); padding-bottom: 15px; }
    .tabs button {
        background: none; border: none; color: #94a3b8; font-size: 1rem; font-weight: 600; cursor: pointer; padding: 10px; transition: .3s;
    }
    .tabs button.active { color: #3b82f6; border-bottom: 2px solid #3b82f6; margin-bottom: -17px; }
    .tabs button:hover { color: #fff; }

    h2 { text-align: center; color: #fff; margin-bottom: 20px; font-weight: 700; letter-spacing: 1px; font-size: 1.8rem; }
    
    .hint-box { background: rgba(59, 130, 246, 0.1); border-left: 4px solid #3b82f6; padding: 15px; border-radius: 4px; margin-bottom: 25px; display: flex; gap: 10px; align-items: flex-start; }
    .hint-box p { margin: 0; font-size: 0.9rem; color: #e2e8f0; line-height: 1.4; }
    .hint-box .icon { font-size: 1.2rem; }

    .form-group { margin-bottom: 20px; display: flex; flex-direction: column; }
    label { margin-bottom: 8px; font-size: 0.9rem; color: #94a3b8; font-weight: 500; }
    input {
      padding: 12px 15px; border-radius: 10px; border: 1px solid rgba(255,255,255,0.1);
      background: rgba(15, 23, 42, 0.6); color: #fff; outline: none; transition: .3s; font-size: 1rem;
    }
    input:focus { border-color: #3b82f6; box-shadow: 0 0 15px rgba(59, 130, 246, 0.3); background: rgba(15, 23, 42, 0.9); }
    
    button[type="submit"] {
      width: 100%; padding: 14px; margin-top: 20px; font-size: 1.1rem; cursor: pointer;
      background: linear-gradient(135deg, #3b82f6 0%, #f97316 100%); color: #fff; border: none; border-radius: 10px; font-weight: 600; transition: .3s;
      box-shadow: 0 4px 15px rgba(59, 130, 246, 0.4);
    }
    button[type="submit"]:hover { transform: translateY(-3px); box-shadow: 0 8px 25px rgba(59, 130, 246, 0.6); filter: brightness(1.1); }
    button[type="submit"]:disabled { opacity: 0.7; transform: none; cursor: wait; }
    
    .message { margin-top: 20px; text-align: center; font-size: 0.95rem; color: #4ade80; background: rgba(74, 222, 128, 0.1); padding: 10px; border-radius: 8px; }
    .message.error { color: #f43f5e; background: rgba(244, 63, 94, 0.1); }

    .fade-in { animation: fadeIn 0.8s ease-out; }
    @keyframes fadeIn { from { opacity: 0; transform: translateY(20px); } to { opacity: 1; transform: translateY(0); } }
  `]
})
export class AuthComponent {
  mode: 'login' | 'activate' | 'setPassword' = 'login';
  activationStep: 'request-code' | 'verify-code' = 'request-code'; // New state

  form: FormGroup;
  loading = false;
  message = '';
  isError = false;

  tempUsernameForSetPass = '';
  tempEmailForActivation = ''; // Store email for step 2

  constructor(private fb: FormBuilder, private authService: AuthService, private router: Router) {
    this.form = this.fb.group({
      userName: ['', Validators.required],
      email: [''], // Added Email field
      password: [''],
      token: [''],
      confirmPassword: ['']
    });
  }

  switchMode(mode: 'login' | 'activate'): void {
    this.mode = mode;
    this.message = '';
    this.isError = false;
    this.activationStep = 'request-code'; // Reset step
    this.form.reset();
  }

  onSubmit(): void {
    if (this.form.invalid) {
      // If email is missing in activate mode step 1, show error
      if (this.mode === 'activate' && this.activationStep === 'request-code' && !this.form.value.email) {
        this.handleError({ error: { message: 'Lütfen kullanıcı adı ve e-posta giriniz.' } });
        return;
      }
      // For other cases where form is invalid (e.g., missing username in login, or passwords don't match in step 2)
      // The form.invalid check at the top is sufficient, but we can add more specific messages if needed.
      if (this.mode === 'activate' && this.activationStep === 'verify-code' && (!this.form.value.password || !this.form.value.confirmPassword || !this.form.value.token)) {
        this.handleError({ error: { message: 'Lütfen tüm alanları doldurun.' } });
        return;
      }
      if (this.mode === 'login' && (!this.form.value.userName || !this.form.value.password)) {
        this.handleError({ error: { message: 'Lütfen kullanıcı adı ve şifre giriniz.' } });
        return;
      }
      return; // Prevent submission if form is invalid and not handled by specific checks above
    }

    this.loading = true;
    this.message = '';
    this.isError = false;

    const { userName, email, password, token, confirmPassword } = this.form.value;

    if (this.mode === 'activate') {
      if (this.activationStep === 'request-code') {
        // STEP 1: Request Code
        if (!email) { this.loading = false; return; }

        this.authService.initiateActivation({ username: userName, email: email }).subscribe({
          next: (res) => {
            this.loading = false;
            this.message = 'Aktivasyon kodu e-posta adresinize gönderildi. (Konsolu Kontrol Edin)';
            this.activationStep = 'verify-code'; // Move to step 2
            this.tempEmailForActivation = email;
            // Keep username filled
          },
          error: (err) => this.handleError(err)
        });
      }
      else {
        // STEP 2: Verify Code & Set Password
        if (password !== confirmPassword) {
          this.handleError({ error: { message: 'Şifreler eşleşmiyor.' } });
          return;
        }

        this.authService.completeActivation({
          username: userName,
          email: this.tempEmailForActivation,
          code: token,
          newPassword: password
        }).subscribe({
          next: (res) => {
            this.loading = false;
            this.message = 'Hesap başarıyla etkinleştirildi! Giriş yapabilirsiniz.';
            setTimeout(() => {
              this.switchMode('login');
              this.form.patchValue({ userName: userName });
            }, 2000);
          },
          error: (err) => this.handleError(err)
        });
      }
    }
    else if (this.mode === 'login') {
      const payload: LoginRequest = { username: userName, password: password || '' };
      this.authService.login(payload).subscribe({
        next: (res: any) => {
          this.loading = false;
          this.message = 'Giriş başarılı. Yönlendiriliyorsunuz...';

          // Get user role and capitalize first letter for URL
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
    this.message = err?.error?.message ?? 'Bir hata oluştu.';
    console.error(err);
  }
}
