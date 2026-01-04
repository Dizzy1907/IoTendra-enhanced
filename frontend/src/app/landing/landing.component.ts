import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';

@Component({
  selector: 'app-landing',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="landing-container">
      <div class="video-background">
        <video autoplay muted loop playsinline>
          <source src="assets/background.mp4" type="video/mp4">
          Your browser does not support the video tag.
        </video>
        <div class="overlay"></div>
      </div>

      <div class="content">
        <div class="hero">
          <h1 class="bounce-in">Welcome to <span class="highlight">IoTendra</span></h1>
          <p class="fade-in-up">Experience the future of smart living.</p>
          
          <div class="actions fade-in-up delay-200">
             <button class="btn-primary" (click)="navigateTo('login')">Login</button>
             <!-- <button class="btn-secondary" (click)="navigateTo('register')">Hakkımızda</button> -->
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .landing-container { position: relative; width: 100vw; height: 100vh; overflow: hidden; font-family: 'Outfit', sans-serif; color: #fff; }
    
    .video-background { position: absolute; top: 0; left: 0; width: 100%; height: 100%; z-index: 0; }
    video { object-fit: cover; width: 100%; height: 100%; }
    .overlay { position: absolute; top: 0; left: 0; width: 100%; height: 100%; background: linear-gradient(135deg, rgba(10, 14, 23, 0.9), rgba(59, 130, 246, 0.2), rgba(249, 115, 22, 0.15)); backdrop-filter: blur(2px); }

    .content { position: relative; z-index: 10; height: 100%; display: flex; flex-direction: column; justify-content: center; align-items: center; text-align: center; padding: 20px; }

    h1 { font-size: 4rem; margin-bottom: 20px; text-shadow: 0 0 30px rgba(0,0,0,0.5); font-weight: 700; letter-spacing: -1px; }
    .highlight { color: #3b82f6; text-shadow: 0 0 20px rgba(59, 130, 246, 0.6); }

    p { font-size: 1.5rem; color: #cbd5e1; margin-bottom: 40px; max-width: 600px; font-weight: 300; }

    .actions { display: flex; gap: 20px; justify-content: center; }
    
    button { padding: 15px 40px; border-radius: 30px; border: none; font-size: 1.1rem; font-weight: 600; cursor: pointer; transition: all 0.3s ease; text-transform: uppercase; letter-spacing: 1px; }
    
    .btn-primary { background: linear-gradient(135deg, #3b82f6 0%, #f97316 100%); color: #fff; box-shadow: 0 0 20px rgba(59, 130, 246, 0.4); }
    .btn-primary:hover { transform: translateY(-5px); box-shadow: 0 10px 30px rgba(59, 130, 246, 0.6); background: linear-gradient(135deg, #60a5fa 0%, #fb923c 100%); }

    .btn-secondary { background: rgba(255,255,255,0.1); color: #fff; border: 1px solid rgba(255,255,255,0.2); backdrop-filter: blur(5px); }
    .btn-secondary:hover { background: rgba(255,255,255,0.2); transform: translateY(-5px); }

    /* Animations */
    .bounce-in { animation: bounceIn 1s cubic-bezier(0.215, 0.61, 0.355, 1) both; }
    .fade-in-up { animation: fadeInUp 1s both 0.5s; }
    .delay-200 { animation-delay: 0.8s; }

    @keyframes bounceIn {
      0% { opacity: 0; transform: scale3d(0.3, 0.3, 0.3); }
      20% { transform: scale3d(1.1, 1.1, 1.1); }
      40% { transform: scale3d(0.9, 0.9, 0.9); }
      60% { opacity: 1; transform: scale3d(1.03, 1.03, 1.03); }
      80% { transform: scale3d(0.97, 0.97, 0.97); }
      100% { opacity: 1; transform: scale3d(1, 1, 1); }
    }
    @keyframes fadeInUp {
      from { opacity: 0; transform: translate3d(0, 40px, 0); }
      to { opacity: 1; transform: translate3d(0, 0, 0); }
    }
  `]
})
export class LandingComponent {
  constructor(private router: Router) { }

  navigateTo(path: string) {
    if (path === 'login') {
      this.router.navigate(['/login']);
    } else {
      // Placeholder
      alert('Hakkımızda sayfası yakında!');
    }
  }
}
