import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ThemeService } from './services/theme.service';
import { ToastHostComponent } from './ui';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, ToastHostComponent],
  template: `
    <div class="app-container">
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
  constructor(_theme: ThemeService) { } // instantiating it applies the saved theme to <html>
}
