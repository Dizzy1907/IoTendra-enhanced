import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterOutlet } from '@angular/router';
import { ThemeService } from './services/theme.service';
import { ToastHostComponent } from './ui';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, RouterOutlet, ToastHostComponent],
  template: `
    <!-- data-theme only serves old pages that still style via :host-context([data-theme]); removed in Task 17. -->
    <div class="app-container" [attr.data-theme]="themeService.theme$ | async">
      <router-outlet></router-outlet>
    </div>
    <ui-toast-host />
  `,
  styles: [`
    :host { display: block; }
    .app-container { min-height: 100vh; display: flex; flex-direction: column; }
  `]
})
export class AppComponent {
  constructor(public themeService: ThemeService) { }
}
