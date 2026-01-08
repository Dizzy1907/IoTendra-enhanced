import { Component } from '@angular/core';
import { AuthService, User } from '../services/auth.service';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { ThemeService } from '../services/theme.service';


@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="cyber-shell" [attr.data-theme]="themeService.theme$ | async" [class.child-theme]="isChildUser">
      <div class="page-content center-l">
        <div class="profile-card-layout">
          
          <!-- LEFT: USER PROFILE -->
          <div class="profile-card">
             <div class="avatar-container">
               <div *ngIf="isChildUser" class="fun-avatar-badge">🎈</div> 
               <img [src]="resolveUrl(user?.profilePictureUrl) || defaultAvatar" class="avatar-lg" [class.editing]="isEditing">
               <div *ngIf="isEditing" class="avatar-overlay" (click)="fileInput.click()">
                  <span>📷 Upload</span>
               </div>
               <input #fileInput type="file" style="display:none" (change)="onFileSelected($event)" accept="image/*">
             </div>

             <ng-container *ngIf="!isEditing; else editForm">
               <h2>{{ user?.userName }}</h2>
               <p>{{ user?.role }}</p>
               <p class="email" *ngIf="!isChildUser">{{ user?.email }}</p>
               <div class="btn-group">
                  <button class="btn" (click)="enableEdit()">{{ isChildUser ? 'Update My Info' : 'Edit Profile' }}</button>
                  <button class="btn logout" (click)="logout()">Logout</button>
               </div>
             </ng-container>

             <ng-template #editForm>
                <div class="edit-inputs">
                   <div class="form-group">
                      <label>Name</label>
                      <input [(ngModel)]="editData.userName" placeholder="Username" [disabled]="user?.role !== 'Admin' && !isChildUser">
                   </div>
                   <!-- Hide Email/Phone/Address for Child to simplify -->
                   <div class="form-group" *ngIf="!isChildUser">
                      <label>Email</label>
                      <input [(ngModel)]="editData.email" placeholder="Email" disabled> 
                   </div>

                   <div class="form-group" *ngIf="!isChildUser">
                      <label>Phone Number</label>
                      <input [(ngModel)]="editData.phone">
                   </div>

                </div>
                <div class="btn-group">
                   <button class="btn save" (click)="saveProfile()" [disabled]="isUploading">
                     {{ isUploading ? 'Uploading...' : 'Save' }}
                   </button>
                   <button class="btn cancel" (click)="cancelEdit()">Cancel</button>
                </div>
             </ng-template>
          </div>

          <!-- RIGHT: USER PREFERENCES -->
          <div class="settings-card">
              <h3>{{ isChildUser ? 'My Fun Settings' : 'User Preferences' }}</h3>
              
              <div class="setting-row">
                 <span>{{ isChildUser ? 'Dark/Light Theme' : 'Dark Mode' }}</span>
                 <div class="toggle" [class.on]="settings.darkMode" (click)="toggle('darkMode')"></div>
              </div>
              <div class="setting-row">
                 <span>{{ isChildUser ? 'Pop-up Alerts' : 'Notifications' }}</span>
                 <div class="toggle" [class.on]="settings.notifications" (click)="toggle('notifications')"></div>
              </div>
              
              <!-- Notification Methods -->
              <div class="setting-row" *ngIf="!isChildUser">
                 <span>Notification Methods</span>
                 <div class="notification-methods">
                   <label class="checkbox-label">
                     <input type="checkbox" [(ngModel)]="settings.notifyByEmail" (change)="saveSettings()">
                     <span>Email</span>
                   </label>
                   <label class="checkbox-label">
                     <input type="checkbox" [(ngModel)]="settings.notifyBySms" (change)="saveSettings()">
                     <span>SMS</span>
                   </label>
                   <label class="checkbox-label">
                     <input type="checkbox" [(ngModel)]="settings.notifyByWeb" (change)="saveSettings()">
                     <span>Web Push</span>
                   </label>
                 </div>
              </div>
              
              <div class="setting-row" *ngIf="!isChildUser" style="border-bottom:none">
                 <span>Temperature Unit</span>
                 <div class="value-toggle" (click)="toggleUnit()">{{ settings.tempUnit === 'C' ? 'Celsius (°C)' : 'Fahrenheit (°F)' }}</div>
              </div>
          </div>

        </div>
      </div>
    </div>
  `,
  styles: [`
    /* MATCHING HOME THEME */
    :host { display: block; font-family: 'Outfit', sans-serif; height: 100vh; overflow: hidden; }
    .cyber-shell { height: 100%; color: var(--txt); display: flex; flex-direction: column; overflow: hidden; }
    
    /* CHILD OVERRIDES */
    .child-theme .profile-card, .child-theme .settings-card {
        border-radius: 25px;
        border: 4px solid #fff;
        background: #fdf2f8; /* Pinkish-white */
        color: #333;
        box-shadow: 0 10px 0 #fbcfe8;
    }
    /* Child Theme Dark Mode Overrides */
    .child-theme[data-theme='dark'] .profile-card, 
    .child-theme[data-theme='dark'] .settings-card {
        background: #1e293b; /* Dark Slate */
        border-color: #831843; /* Dark Pink Border */
        color: #e2e8f0;
        box-shadow: 0 10px 0 #500724;
    }

    .child-theme h2, .child-theme h3 { color: #db2777; font-family: 'Fredoka', sans-serif; }
    .child-theme[data-theme='dark'] h2, .child-theme[data-theme='dark'] h3 { color: #f472b6; }

    .child-theme .btn { border-radius: 99px; box-shadow: 0 4px 0 rgba(0,0,0,0.2); text-transform:uppercase; letter-spacing:1px; }
    .child-theme .btn:active { transform: translateY(4px); box-shadow:none; }
    .child-theme .btn.cancel { background: #e2e8f0; color: #64748b; border: 2px solid #cbd5e1; } /* Visible cancel for child */
    .child-theme[data-theme='dark'] .btn.cancel { background: #334155; color: #94a3b8; border-color: #475569; }

    .child-theme .nav-links-row { background: #fff; border: 2px solid #fbcfe8; }
    .child-theme[data-theme='dark'] .nav-links-row { background: #1e293b; border-color: #831843; }

    .child-theme .nav-link { color: #db2777; }
    .child-theme[data-theme='dark'] .nav-link { color: #f472b6; }

    .child-theme .nav-link.active::after { background: #db2777; height: 4px; border-radius: 99px; }
    
    .fun-avatar-badge { position: absolute; top: -10px; right: -10px; font-size: 2rem; animation: bounce 2s infinite; }
    @keyframes bounce { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-10px); } }
    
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

    .page-content { padding: 40px; flex: 1; overflow: hidden; }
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
    .btn.save { background: var(--pri); color: #000; }
    .btn.cancel { background: #64748b; color: #fff; } /* More visible gray */
    .btn.cancel:hover { background: #475569; }
    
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
    
    /* NOTIFICATION METHODS CHECKBOXES */
    .notification-methods { display: flex; gap: 15px; flex-wrap: wrap; }
    .checkbox-label { display: flex; align-items: center; gap: 6px; cursor: pointer; font-size: 0.9rem; }
    .checkbox-label input[type="checkbox"] { 
      width: 18px; height: 18px; cursor: pointer; 
      accent-color: var(--pri); 
      border: 1px solid var(--bord);
      border-radius: 3px;
    }
    .checkbox-label span { color: var(--txt); }
    .checkbox-label:hover span { color: var(--pri); }
    
    @keyframes fadein { from { opacity: 0; } to { opacity: 1; } }
  `]
})
export class ProfileComponent {
  user: User | null = null;
  isEditing = false;
  defaultAvatar = 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCIgZmlsbD0iI2RiZTdlNyI+PHBhdGggZD0iTTEyIDJDNi40OCAyIDIgNi40OCAyIDEyczQuNDggMTAgMTAgMTAgMTAtNC40OCAxMC0xMFMxNy41MiAyIDEyIDJ6bTAgM2MzLjMxIDAgNiAyLjY5IDYgNnMtMi42OSA2LTYgNi02LTIuNjktNi02IDIuNjktNiA2LTZ6bTAgMTQuMmMtMi41IDAtNC43MS0xLjI4LTYtMy4yMi4wMy0xLjk5IDQtMy4wOCA2LTMuMDhzNS45NyAxLjA5IDYgMy4wOGMtMS4yOSAxLjk0LTMuNSAzLjIyLTYgMy4yMnoiLz48L3N2Zz4=';

  get isChildUser(): boolean {
    return this.user?.role === 'Child';
  }

  // Settings State
  settings = {
    darkMode: true,
    notifications: true,
    notifyByEmail: true,
    notifyBySms: false,
    notifyByWeb: true,
    tempUnit: 'C',
    gender: 'male'
  };

  // Extended Edit Data
  editData: {
    userName: string;
    email: string;
    profilePictureUrl?: string;
    phone?: string;

    birthDate?: string;
    address?: string;
    gender?: string;
  } = { userName: '', email: '' };

  constructor(
    private authService: AuthService,
    public themeService: ThemeService
  ) {
    this.authService.currentUser$.subscribe(u => {
      this.user = u;
      if (u) {
        // Parse preferences to load extended data
        let prefs: any = {};
        try {
          if (u.preferences) prefs = JSON.parse(u.preferences);
        } catch (e) {
          console.error('Failed to parse preferences', e);
        }

        // Sync settings from current user prefs if available
        if (prefs) {
          this.settings = { ...this.settings, ...prefs };
        }

        this.editData = {
          userName: u.userName,
          email: u.email,
          profilePictureUrl: u.profilePictureUrl,
          phone: u.phoneNumber || '',
          gender: prefs.gender || 'male'
        };
      }
    });

    // Load initial settings
    this.loadSettings();
  }

  /* --- PROFILE EDIT LOGIC --- */
  enableEdit() {
    this.isEditing = true;
    // Refresh edit data from current user state
    if (this.user) {
      let prefs: any = {};
      try { if (this.user.preferences) prefs = JSON.parse(this.user.preferences); } catch { }

      this.editData = {
        userName: this.user.userName,
        email: this.user.email,
        profilePictureUrl: this.user.profilePictureUrl,
        phone: this.user.phoneNumber || '',
        gender: prefs.gender || 'male'
      };
    }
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
      this.isUploading = true;
      this.authService.uploadPhoto(file).subscribe({
        next: (res) => {
          this.editData.profilePictureUrl = res.url;
          this.cacheBuster = Date.now(); // Force refresh for this new image
          // Auto-update of this.user handled by AuthService observation
          this.isUploading = false;
        },
        error: (err) => {
          alert('Upload failed');
          this.isUploading = false;
        }
      });
    }
  }

  saveProfile() {
    if (this.isUploading) return;

    // 1. Update settings locally
    this.settings.gender = this.editData.gender || 'male';

    // 2. Prepare preferences JSON for backend
    const prefsToSave = {
      ...this.settings, // Include all existing settings
      phone: this.editData.phone,

      birthDate: this.editData.birthDate,
      address: this.editData.address,
      gender: this.editData.gender // Ensure gender is saved
    };

    // 3. Send update
    this.authService.updateProfile({
      userName: this.editData.userName,
      profilePictureUrl: this.editData.profilePictureUrl,
      phoneNumber: this.editData.phone,
      preferences: JSON.stringify(prefsToSave)
    }).subscribe({
      next: () => {
        this.cacheBuster = Date.now(); // Ensure we see the latest
        this.isEditing = false;
        // User update triggers subscription to refresh UI
      },
      error: (err) => alert('Update failed: ' + err.message)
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

  /* --- UTILS --- */
  cacheBuster = Date.now();
  isUploading = false;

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

  resolveUrl(url?: string): string | undefined {
    if (!url) return undefined;
    if (url.startsWith('http')) return url;
    // Use stable cache buster to prevent flickering
    return `http://localhost:5083${url}?v=${this.cacheBuster}`;
  }
}
