import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpClientModule } from '@angular/common/http';
import { Router } from '@angular/router';
import { AuthService, RegisterRequest, LoginRequest, User } from './services/auth.service';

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
        <h2 *ngIf="mode === 'login'">Giriş Yap</h2>
        <h2 *ngIf="mode === 'register'">Kayıt Ol (Admin)</h2>
        <h2 *ngIf="mode === 'setPassword'">Şifre Oluştur</h2>

        <div *ngIf="mode === 'login'" class="hint-box">
           <span class="icon">ℹ️</span>
           <p>İlk kez giriş yapıyorsanız kullanıcı adınızı yazıp <strong>doğrudan giriş yap</strong> butonuna tıklayın. Şifre alanı boş bırakılabilir.</p>
        </div>

        <p *ngIf="mode === 'setPassword'" class="info-text">
          İlk girişiniz için lütfen güvenli bir şifre belirleyin.
        </p>

        <form [formGroup]="form" (ngSubmit)="onSubmit()">

          <!-- Register & Login uses Username now -->
          <div class="form-group" *ngIf="mode !== 'setPassword' && mode !== 'login'">
             <!-- Register still asks for UserName and Email, Login asks for UserName -->
             <label for="userName" *ngIf="mode === 'register'">Kullanıcı Adı</label>
          </div>

          <div class="form-group" *ngIf="mode === 'login' || mode === 'register'">
            <label for="usernameInput">{{ mode === 'login' ? 'Kullanıcı Adı' : 'Kullanıcı Adı' }}</label>
            <input id="usernameInput" type="text" formControlName="userName" placeholder="örn: melike" />
          </div>

          <div class="form-group" *ngIf="mode === 'register'">
            <label for="email">E-posta</label>
            <input id="email" type="email" formControlName="email" />
          </div>

          <div class="form-group">
            <label for="password">{{ mode === 'setPassword' ? 'Yeni Şifre' : 'Şifre' }}</label>
            <input id="password" type="password" formControlName="password" [placeholder]="mode === 'login' ? 'İlk girişte boş bırakın' : ''" />
          </div>

          <div class="form-group" *ngIf="mode === 'setPassword'">
             <label for="confirmPass">Şifre Tekrar</label>
             <input id="confirmPass" type="password" [formControlName]="'confirmPassword'" />
          </div>

          <button type="submit" [disabled]="form.invalid || loading">
            <span *ngIf="loading" class="spinner"></span>
            {{ mode === 'login' ? 'Giriş Yap' : (mode === 'register' ? 'Kayıt Ol' : 'Şifreyi Kaydet') }}
          </button>
        </form>

        <p class="switch" *ngIf="mode !== 'setPassword'">
          <span *ngIf="mode === 'login'">
            <!-- Admin registration usually hidden, but keeping for now per user request compat -->
          </span>
          <span *ngIf="mode === 'register'">
            Zaten hesabın var mı?
            <button type="button" (click)="switchMode('login')">Giriş Yap</button>
          </span>
        </p>

        <p class="message" *ngIf="message" [class.error]="isError">{{ message }}</p>
      </div>
    </div>
  `,
  styles: [`
    .auth-wrapper { position: relative; width: 100vw; height: 100vh; display: flex; justify-content: center; align-items: center; overflow: hidden; background: #000; }
    .video-bg { position: absolute; top:0; left:0; width:100%; height:100%; z-index:0; }
    .video-bg video { width: 100%; height: 100%; object-fit: cover; }
    /* Darkened overlay from 0.6 to 0.75 per user request */
    .video-bg .overlay { position: absolute; top:0; left:0; width:100%; height:100%; background: rgba(5, 10, 20, 0.75); backdrop-filter: blur(3px); }

    .auth-container {
      position: relative; z-index: 10;
      width: 100%; max-width: 420px; padding: 40px; border-radius: 20px;
      box-shadow: 0 20px 50px rgba(0,0,0,0.6); font-family: 'Outfit', sans-serif;
      /* Darkened container background from 0.7 to 0.8 */
      background: rgba(15, 23, 42, 0.85); color: #fff; border: 1px solid rgba(255,255,255,0.08);
      backdrop-filter: blur(20px);
    }
    
    h2 { text-align: center; color: #fff; margin-bottom: 30px; font-weight: 700; letter-spacing: 1px; font-size: 2rem; text-shadow: 0 0 10px rgba(34, 211, 238, 0.5); }
    
    .hint-box { background: rgba(34, 211, 238, 0.1); border-left: 4px solid #22d3ee; padding: 15px; border-radius: 4px; margin-bottom: 25px; display: flex; gap: 10px; align-items: flex-start; }
    .hint-box p { margin: 0; font-size: 0.85rem; color: #e2e8f0; line-height: 1.4; }
    .hint-box .icon { font-size: 1.2rem; }

    .form-group { margin-bottom: 20px; display: flex; flex-direction: column; }
    label { margin-bottom: 8px; font-size: 0.9rem; color: #94a3b8; font-weight: 500; }
    input {
      padding: 12px 15px; border-radius: 10px; border: 1px solid rgba(255,255,255,0.1);
      background: rgba(15, 23, 42, 0.6); color: #fff; outline: none; transition: .3s; font-size: 1rem;
    }
    input:focus { border-color: #22d3ee; box-shadow: 0 0 15px rgba(34, 211, 238, 0.3); background: rgba(15, 23, 42, 0.9); }
    
    button[type="submit"] {
      width: 100%; padding: 14px; margin-top: 10px; font-size: 1.1rem; cursor: pointer;
      background: linear-gradient(135deg, #22d3ee 0%, #0ea5e9 100%); color: #fff; border: none; border-radius: 10px; font-weight: 600; transition: .3s;
      box-shadow: 0 4px 15px rgba(14, 165, 233, 0.4);
    }
    button[type="submit"]:hover { transform: translateY(-3px); box-shadow: 0 8px 25px rgba(14, 165, 233, 0.6); filter: brightness(1.1); }
    button[type="submit"]:disabled { opacity: 0.7; transform: none; cursor: wait; }
    
    .switch { text-align: center; margin-top: 20px; font-size: 0.9rem; color: #94a3b8; }
    .switch button { background: none; border: none; color: #22d3ee; cursor: pointer; font-weight: 600; margin-left: 5px; }
    .switch button:hover { text-decoration: underline; }
    
    .message { margin-top: 20px; text-align: center; font-size: 0.95rem; color: #4ade80; background: rgba(74, 222, 128, 0.1); padding: 10px; border-radius: 8px; }
    .message.error { color: #f43f5e; background: rgba(244, 63, 94, 0.1); }
    .info-text { text-align: center; color: #cbd5e1; margin-bottom: 25px; font-size: 0.95rem; }

    .fade-in { animation: fadeIn 0.8s ease-out; }
    @keyframes fadeIn { from { opacity: 0; transform: translateY(20px); } to { opacity: 1; transform: translateY(0); } }
  `]
})
export class AuthComponent {
  mode: 'login' | 'register' | 'setPassword' = 'login';
  form: FormGroup;
  loading = false;
  message = '';
  isError = false;

  tempUsernameForSetPass = '';

  constructor(private fb: FormBuilder, private authService: AuthService, private router: Router) {
    this.form = this.fb.group({
      userName: ['', Validators.required],
      email: [''], // Email optional for login
      password: [''], // Password optional for first login check
      confirmPassword: [''] // Only for setPassword
    });
  }

  switchMode(mode: 'login' | 'register'): void {
    this.mode = mode;
    this.message = '';
    this.isError = false;
    // Reset validations based on mode if needed, easiest is just relax valid
  }

  onSubmit(): void {
    if (this.mode !== 'setPassword' && this.form.get('userName')?.invalid) return; // Basic check

    this.loading = true;
    this.message = '';
    this.isError = false;

    const { userName, email, password, confirmPassword } = this.form.value;

    if (this.mode === 'register') {
      const payload: RegisterRequest = { userName, email, password };
      this.authService.register(payload).subscribe({
        next: () => {
          this.loading = false;
          this.message = 'Kayıt başarılı. Giriş yapabilirsiniz.';
          this.mode = 'login';
        },
        error: (err) => this.handleError(err)
      });
    }
    else if (this.mode === 'login') {
      const payload: LoginRequest = { Username: userName, Password: password || '' };
      this.authService.login(payload).subscribe({
        next: (res: any) => {
          this.loading = false;
          if (res.status === 'FIRST_LOGIN_REQUIRED') {
            this.mode = 'setPassword';
            this.tempUsernameForSetPass = res.username;
            this.form.get('userName')?.disable(); // Lock username
            this.form.patchValue({ password: '' });
            this.form.get('password')?.setValidators([Validators.required, Validators.minLength(4)]);
            this.form.get('password')?.updateValueAndValidity();
            this.form.get('confirmPassword')?.setValidators([Validators.required]);
            this.form.get('confirmPassword')?.updateValueAndValidity();
          } else {
            this.message = `Hoş geldin, ${res.userName}!`;
            // Use user role to redirect? Or just home
            setTimeout(() => this.router.navigate(['/home']), 800);
          }
        },
        error: (err) => this.handleError(err)
      });
    }
    else if (this.mode === 'setPassword') {
      if (password !== confirmPassword) {
        this.loading = false;
        this.message = 'Şifreler eşleşmiyor.';
        this.isError = true;
        return;
      }

      this.authService.setPassword({ username: this.tempUsernameForSetPass, newPassword: password }).subscribe({
        next: (res) => {
          this.loading = false;
          this.message = 'Şifre başarıyla oluşturuldu! Yönlendiriliyorsunuz...';
          setTimeout(() => this.router.navigate(['/home']), 1500);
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
