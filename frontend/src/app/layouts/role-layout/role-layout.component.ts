import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterOutlet, Router } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { ThemeService } from '../../services/theme.service';
import { NavbarComponent } from '../../shared/components/navbar/navbar.component';
import { VoiceAssistantComponent } from '../../shared/components/voice-assistant/voice-assistant.component';

@Component({
  selector: 'app-role-layout',
  standalone: true,
  imports: [CommonModule, RouterOutlet, NavbarComponent, VoiceAssistantComponent],
  template: `
    <div class="cyberbell" [attr.data-theme]="theme$ | async" [class.child-theme]="isChildUser">
      <!-- GLOBAL NAVIGATION BAR -->
      <app-navbar></app-navbar>

      <!-- MAIN CONTENT AREA -->
      <router-outlet></router-outlet>
      
      <!-- VOICE ASSISTANT -->
      <app-voice-assistant></app-voice-assistant>
    </div>
  `,
  styles: [`
    @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700&display=swap');
    
    :host { 
      display: block; 
      font-family: 'Outfit', sans-serif; 
      min-height: 100vh;
      padding-top: 80px; /* Space for fixed navbar */
    }
    .cyber-shell { min-height: 100vh; color: var(--txt); }
  `]
})
export class RoleLayoutComponent {
  currentUser$ = this.authService.currentUser$;
  theme$ = this.themeService.theme$;

  constructor(
    public authService: AuthService,
    public themeService: ThemeService,
    private router: Router
  ) { }

  get userRole(): string {
    const role = this.authService.currentUser?.role || 'User';
    return role.charAt(0).toUpperCase() + role.slice(1).toLowerCase();
  }

  get isAdmin(): boolean {
    return this.authService.currentUser?.role === 'Admin';
  }

  get isChildUser(): boolean {
    return this.userRole === 'Child';
  }

  toggleTheme(): void {
    this.themeService.toggleTheme();
  }

  logout(): void {
    this.authService.logout();
  }
}
