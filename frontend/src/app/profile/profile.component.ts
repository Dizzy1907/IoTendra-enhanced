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
    <div class="cyber-shell" [attr.data-theme]="themeService.theme$ | async">
      <!-- REDUNDANT NAV REMOVED -->

      <div class="page-content center-l">
        <div class="profile-card-layout">
          
          <!-- LEFT: USER PROFILE -->
          <div class="profile-card">
             <div class="avatar-container">
               <img [src]="resolveUrl(user?.profilePictureUrl)" class="avatar-lg" [class.editing]="isEditing">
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

                   <div class="form-group">
                      <label>Phone Number</label>
                      <input [(ngModel)]="editData.phone" placeholder="+1 234 567 8900">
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
    
    /* NAV REMOVED */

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

  // Extended Edit Data
  editData: {
    userName: string;
    email: string;
    profilePictureUrl?: string;
    phone?: string;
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
          phone: u.phoneNumber || ''
        };
      }
    });

    // Load initial settings
    this.loadSettings();
  }

  /* --- PROFILE EDIT LOGIC --- */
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
        phone: this.user.phoneNumber || ''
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
      this.authService.uploadPhoto(file).subscribe({
        next: (res) => {
          // AuthService now updates currentUser automatically
          // Just update editData for the form
          this.editData.profilePictureUrl = res.url;
        },
        error: (err) => alert('Upload failed')
      });
    }
  }

  saveProfile() {
    const prefsToSave = {
      ...this.settings
    };

    // 3. Send update
    this.authService.updateProfile({
      userName: this.editData.userName,
      profilePictureUrl: this.editData.profilePictureUrl,
      phoneNumber: this.editData.phone,
      preferences: JSON.stringify(prefsToSave)
    }).subscribe({
      next: () => {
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
  resolveUrl(url?: string): string {
    if (!url) {
      return 'data:image/svg+xml;charset=utf-8,%3Csvg xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22 viewBox%3D%220 0 24 24%22 fill%3D%22none%22 stroke%3D%22%2394a3b8%22 stroke-width%3D%222%22 stroke-linecap%3D%22round%22 stroke-linejoin%3D%22round%22%3E%3Cpath d%3D%22M20 21v-2a4 4 0 0 0-4-4H4a4 4 0 0 0-4 4v2%22%2F%3E%3Ccircle cx%3D%2212%22 cy%3D%227%22 r%3D%224%22%2F%3E%3C%2Fsvg%3E';
    }
    if (url.startsWith('http')) return url;
    const cleanUrl = url.startsWith('/') ? url : `/${url}`;
    return `http://localhost:5083${cleanUrl}`;
  }
}
