import { Component } from '@angular/core';
import { AuthService, User } from '../services/auth.service';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { ThemeService } from '../services/theme.service';


@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [CommonModule, RouterLink, FormsModule],
  template: `
    <div class="cyber-shell" [attr.data-theme]="themeService.theme$ | async">
      <!-- NAV MATCHING HOME -->
      <nav class="cyber-nav">
        <div class="nav-left">
           <button class="nav-icon-btn back-home" routerLink="/home"><svg viewBox="0 0 24 24"><path d="M19 12H5"/><path d="M12 19l-7-7 7-7"/></svg></button>
           <div class="nav-links-row">
             <a class="nav-link" routerLink="/home">Home</a>
             <a class="nav-link" routerLink="/tour">Tour</a>
             <a class="nav-link" *ngIf="user?.role === 'Admin'" routerLink="/security">Security</a>
             <a class="nav-link active">Profile</a>
           </div>
        </div>
        <div class="nav-right">
           <div class="user-avatars">
               <!-- Small avatar in nav loops back to profile (current page) -->
               <img [src]="resolveUrl(user?.profilePictureUrl) || 'https://i.pravatar.cc/150?u=1'" class="avatar">
           </div>
        </div>
      </nav>

      <div class="page-content center-l">
        <div class="profile-card-layout">
          
          <!-- LEFT: USER PROFILE -->
          <div class="profile-card">
             <div class="avatar-container">
               <img [src]="resolveUrl(user?.profilePictureUrl) || 'https://i.pravatar.cc/150?u=1'" class="avatar-lg" [class.editing]="isEditing">
               <div *ngIf="isEditing" class="avatar-overlay" (click)="fileInput.click()">
                  <span>📷 Upload</span>
               </div>
               <input #fileInput type="file" style="display:none" (change)="onFileSelected($event)" accept="image/*">
             </div>

             <ng-container *ngIf="!isEditing; else editForm">
               <h2>{{ user?.userName }}</h2>
               <p>{{ user?.role }}</p>
               <p class="email">{{ user?.email }}</p>
               <div class="btn-group">
                  <button class="btn" (click)="enableEdit()">Edit Profile</button>
                  <button class="btn logout" (click)="logout()">Logout</button>
               </div>
             </ng-container>

             <ng-template #editForm>
                <div class="edit-inputs">
                   <div class="form-group">
                      <label>Username</label>
                      <input [(ngModel)]="editData.userName" placeholder="Username" [disabled]="user?.role !== 'Admin'" [class.disabled]="user?.role !== 'Admin'">
                      <small *ngIf="user?.role !== 'Admin'" style="color: var(--mut); font-size: 0.8rem;">Only Admin can change username</small>
                   </div>
                   <div class="form-group">
                      <label>Email</label>
                      <input [(ngModel)]="editData.email" placeholder="Email" disabled> 
                   </div>
                </div>
                <div class="btn-group">
                   <button class="btn save" (click)="saveProfile()">Save</button>
                   <button class="btn cancel" (click)="cancelEdit()">Cancel</button>
                </div>
             </ng-template>
          </div>

          <!-- RIGHT: USER PREFERENCES (Merged Settings) -->
          <div class="settings-card">
              <h3>User Preferences</h3>
              
              <div class="setting-row">
                 <span>Dark Mode</span>
                 <div class="toggle" [class.on]="settings.darkMode" (click)="toggle('darkMode')"></div>
              </div>
              <div class="setting-row">
                 <span>Voice Commands</span>
                 <div class="toggle" [class.on]="settings.voiceCommands" (click)="toggle('voiceCommands')"></div>
              </div>
              <div class="setting-row">
                 <span>Notifications</span>
                 <div class="toggle" [class.on]="settings.notifications" (click)="toggle('notifications')"></div>
              </div>
              <div class="setting-row">
                 <span>Reduced Motion</span>
                 <div class="toggle" [class.on]="!settings.animations" (click)="toggle('animations')"></div>
              </div>
              <div class="setting-row">
                 <span>Temperature Unit</span>
                 <div class="value-toggle" (click)="toggleUnit()">{{ settings.tempUnit === 'C' ? 'Celsius (°C)' : 'Fahrenheit (°F)' }}</div>
              </div>
              <div class="setting-row" style="border-bottom:none">
                 <span>Firmware Version</span>
                 <span class="val">v2.4.1</span>
              </div>
          </div>

        </div>
      </div>
    </div>
  `,
  styles: [`
    /* MATCHING HOME THEME */
    :host { display: block; font-family: 'Outfit', sans-serif; min-height: 100vh; }
    .cyber-shell { min-height: 100vh; color: var(--txt); display: flex; flex-direction: column; overflow: hidden; }
    
    /* NAV */
    .cyber-nav { display: flex; justify-content: space-between; align-items: center; margin-bottom: 30px; padding: 20px 40px; }
    .nav-left { display: flex; align-items: center; gap: 20px; }
    .nav-links-row { display: flex; align-items: center; gap: 20px; background: rgba(0,0,0,0.2); padding: 10px 20px; border-radius: 99px; border: 1px solid var(--bord); }
    
    .nav-icon-btn { background: none; border: none; color: var(--pri); cursor: pointer; display:grid; place-items:center; }
    .nav-icon-btn svg { width: 24px; height: 24px; stroke: currentColor; fill:none; stroke-width: 2; }
    
    .nav-link { color: var(--mut); text-decoration: none; font-weight: 500; cursor: pointer; transition: .2s; position: relative; }
    .nav-link:hover, .nav-link.active { color: #fff; }
    .nav-link.active::after { content:''; position: absolute; bottom: -6px; left: 0; right: 0; height: 2px; background: var(--pri); box-shadow: 0 0 10px var(--pri); }

    .nav-right { display: flex; align-items: center; gap: 20px; }
    .user-avatars { display: flex; }
    .avatar { width: 36px; height: 36px; border-radius: 50%; border: 2px solid var(--bg); }

    .page-content { padding: 40px; flex: 1; overflow-y: auto; }
    .center-l { display: flex; justify-content: center; align-items: flex-start; }
    
    /* TWO COLUMN LAYOUT */
    .profile-card-layout {
      display: flex; gap: 30px; width: 100%; max-width: 900px; flex-wrap: wrap; justify-content: center;
    }

    /* SHARED CARD STYLES */
    .profile-card, .settings-card { 
        background: var(--bg-card); backdrop-filter: blur(20px); 
        padding: 40px; border-radius: 20px; 
        border: 1px solid var(--bord); 
        box-shadow: 0 20px 50px rgba(0,0,0,0.3); 
    }

    /* PROFILE CARD SPECIFIC */
    .profile-card { flex: 1; min-width: 300px; text-align: center; }
    
    .avatar-container { position: relative; width: 120px; height: 120px; margin: 0 auto 20px; }
    .avatar-lg { width: 100%; height: 100%; border-radius: 50%; border: 3px solid var(--pri); object-fit: cover; }
    .avatar-lg.editing { border-style: dashed; opacity: 0.7; }
    .avatar-overlay { position: absolute; top:0; left:0; width:100%; height:100%; background: rgba(0,0,0,0.6); border-radius: 50%; display: flex; align-items: center; justify-content: center; cursor: pointer; animation: fadein 0.2s; color: #fff; font-weight: bold; }
    
    .email { color: var(--mut); font-size: 0.9rem; margin-bottom: 20px; }
    .btn-group { display: flex; justify-content: center; gap: 10px; margin-top: 10px; }
    .btn { background: var(--pri); border: none; padding: 10px 20px; border-radius: 6px; font-weight: bold; cursor: pointer; transition: .2s; color: #000; }
    .btn:hover { transform: translateY(-2px); box-shadow: 0 5px 15px rgba(255, 213, 79, 0.3); }
    .btn.logout { background: var(--warn); color: #fff; }
    .btn.save { background: var(--pri); }
    .btn.cancel { background: rgba(255,255,255,0.1); color: #fff; }
    
    .edit-inputs { text-align: left; }
    .form-group { margin-bottom: 15px; }
    .form-group label { display: block; font-size: 0.85rem; color: var(--mut); margin-bottom: 5px; }
    .form-group input { width: 100%; padding: 10px; background: rgba(0,0,0,0.3); border: 1px solid var(--bord); border-radius: 6px; color: var(--txt); }
    .form-group input:disabled, .form-group input.disabled { opacity: 0.5; cursor: not-allowed; background: rgba(255,255,255,0.05); }

    /* SETTINGS CARD SPECIFIC */
    .settings-card { flex: 1.2; min-width: 350px; display: flex; flex-direction: column; }
    .settings-card h3 { margin-top: 0; margin-bottom: 20px; color: var(--pri); font-weight: 500; font-size: 1.2rem; border-bottom: 1px solid var(--bord); padding-bottom: 15px; }

    .setting-row { display: flex; justify-content: space-between; align-items: center; padding: 15px 0; border-bottom: 1px solid var(--bord); }
    .setting-row span { font-weight: 400; color: var(--txt); }
    
    /* TOGGLE SWITCH */
    .toggle { width: 44px; height: 24px; background: #334155; border-radius: 20px; position: relative; cursor: pointer; transition: 0.3s; }
    .toggle.on { background: var(--pri); box-shadow: 0 0 8px var(--pri); }
    .toggle:hover { opacity: 0.9; }
    .toggle::after { content: ''; position: absolute; left: 2px; top: 2px; width: 20px; height: 20px; background: #fff; border-radius: 50%; transition: .3s; }
    .toggle.on::after { left: 22px; }
    
    .value-toggle { cursor: pointer; padding: 6px 12px; background: rgba(255, 213, 79, 0.1); color: var(--pri); border-radius: 8px; transition: 0.3s; border: 1px solid transparent; font-size: 0.9rem; }
    .value-toggle:hover { background: rgba(255, 213, 79, 0.2); border-color: var(--pri); }
    .val { color: var(--mut); font-family: monospace; }
    
    @keyframes fadein { from { opacity: 0; } to { opacity: 1; } }
  `]
})
export class ProfileComponent {
  user: User | null = null;
  isEditing = false;

  // Settings State
  settings = {
    darkMode: true,
    voiceCommands: true,
    notifications: true,
    animations: true,
    tempUnit: 'C'
  };

  editData: { userName: string; email: string; profilePictureUrl?: string } = { userName: '', email: '' };

  constructor(
    private authService: AuthService,
    public themeService: ThemeService
  ) {
    this.authService.currentUser$.subscribe(u => {
      this.user = u;
      if (u) {
        this.editData = { userName: u.userName, email: u.email, profilePictureUrl: u.profilePictureUrl };
      }
    });

    // Load initial settings
    this.loadSettings();
  }

  /* --- PROFILE EDIT LOGIC --- */
  enableEdit() {
    this.isEditing = true;
  }

  cancelEdit() {
    this.isEditing = false;
    if (this.user) {
      this.editData = { userName: this.user.userName, email: this.user.email, profilePictureUrl: this.user.profilePictureUrl };
    }
  }

  logout() {
    this.authService.logout();
  }

  onFileSelected(event: any) {
    const file = event.target.files[0];
    if (file) {
      this.authService.uploadPhoto(file).subscribe({
        next: (res) => {
          this.editData.profilePictureUrl = res.url;
          // Optimistic update for preview
          if (this.user) this.user = { ...this.user, profilePictureUrl: res.url };
        },
        error: (err) => alert('Upload failed')
      });
    }
  }

  saveProfile() {
    this.authService.updateProfile({
      userName: this.editData.userName,
      profilePictureUrl: this.editData.profilePictureUrl,
      email: this.editData.email
    }).subscribe({
      next: () => {
        this.isEditing = false;
      },
      error: (err) => alert('Save failed')
    });
  }

  /* --- SETTINGS LOGIC --- */
  loadSettings() {
    this.authService.getPreferences().subscribe({
      next: (prefs) => {
        if (prefs && Object.keys(prefs).length > 0) {
          this.settings = { ...this.settings, ...prefs };
          this.themeService.setTheme(this.settings.darkMode ? 'dark' : 'light');
        }
      }
    });
  }

  toggle(key: keyof typeof this.settings) {
    if (typeof this.settings[key] === 'boolean') {
      (this.settings as any)[key] = !this.settings[key];
    }
    // Side effects
    if (key === 'darkMode') {
      this.themeService.setTheme(this.settings.darkMode ? 'dark' : 'light');
    }
    this.saveSettings();
  }

  toggleUnit() {
    this.settings.tempUnit = this.settings.tempUnit === 'C' ? 'F' : 'C';
    this.saveSettings();
  }

  saveSettings() {
    this.authService.updatePreferences(this.settings).subscribe();
  }

  /* --- UTILS --- */
  resolveUrl(url?: string): string | undefined {
    if (!url) return undefined;
    if (url.startsWith('http')) return url;
    return `http://localhost:5084${url}`;
  }
}
