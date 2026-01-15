import { Component, OnDestroy, signal, inject, NgZone } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';

@Component({
  selector: 'app-voice-assistant',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="voice-container">
      <!-- Ambient Visual Background (WAVES) -->
      <div class="wave-visual">
        <div class="wave wave1"></div>
        <div class="wave wave2"></div>
        <div class="wave wave3"></div>
      </div>

      <!-- Main Mic Button -->
      <div class="mic-wrapper">
        <button class="mic-btn" [class.listening]="isListening()" (click)="toggleListening()">
          <svg viewBox="0 0 24 24" class="mic-icon">
            <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/>
            <path d="M19 10v2a7 7 0 0 1-14 0v-2"/>
            <line x1="12" y1="19" x2="12" y2="23"/>
            <line x1="8" y1="23" x2="16" y2="23"/>
          </svg>
        </button>
        <!-- Pulse Rings -->
        <div class="pulse-ring" *ngIf="isListening()"></div>
      </div>

      <!-- Status Text -->
      <div class="status-text" *ngIf="isListening()">
        {{ transcript() || 'Dinliyorum...' }}
      </div>
    </div>
  `,
  styles: [`
    :host {
      position: fixed;
      bottom: 0; left: 0; right: 0;
      z-index: 9999;
      pointer-events: none;
      height: 0; /* Allow clicks to pass through emptiness */
    }

    .voice-container {
      position: absolute;
      bottom: 0; left: 0;
      width: 100%; /* Strictly match viewport width via host */
      height: 220px; /* Taller for better spatial coverage */
      display: flex;
      justify-content: center;
      align-items: flex-end;
      padding-bottom: 24px;
      overflow: hidden;
    }

    /* WAVE ANIMATION BACKGROUND */
    .wave-visual {
      position: absolute;
      bottom: 0; left: 0;
      width: 100%;
      height: 100%;
      z-index: 1;
      pointer-events: none;
      /* Remove mask to let the glow shine */
      mask-image: none;
      background: linear-gradient(to top, rgba(15, 23, 42, 0.8) 0%, transparent 100%); 
    }

    .wave {
      position: absolute;
      bottom: 0; left: 0;
      width: 200%;
      height: 100%;
      background-repeat: repeat-x;
      background-position: 0 bottom;
      transform-origin: center bottom;
    }

    /* NEON SINE WAVES (Seamless) */
    .wave1 {
      /* Cyan/Teal Line */
      /* Path: M0 100 Q 300 50 600 100 T 1200 100 */
      background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 1200 200' fill='none' xmlns='http://www.w3.org/2000/svg' preserveAspectRatio='none'%3E%3Cpath d='M0 100 Q 300 50 600 100 T 1200 100' stroke='%2322d3ee' stroke-width='2' stroke-linecap='square'/%3E%3C/svg%3E");
      background-size: 50% 100%;
      animation: wave-slide 6s linear infinite;
      z-index: 3;
      filter: drop-shadow(0 0 5px rgba(34, 211, 238, 0.9));
      opacity: 1;
    }
    .wave2 {
      /* Purple/Pink Line */
      /* Path: M0 120 Q 300 170 600 120 T 1200 120 */
      background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 1200 200' fill='none' xmlns='http://www.w3.org/2000/svg' preserveAspectRatio='none'%3E%3Cpath d='M0 120 Q 300 170 600 120 T 1200 120' stroke='%23d946ef' stroke-width='2' stroke-linecap='square'/%3E%3C/svg%3E");
      background-size: 50% 100%;
      animation: wave-slide 9s linear infinite reverse;
      z-index: 2;
      filter: drop-shadow(0 0 5px rgba(217, 70, 239, 0.7));
      opacity: 0.8;
    }
    .wave3 {
      /* Blue Line */
      /* Path: M0 80 Q 300 30 600 80 T 1200 80 */
      background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 1200 200' fill='none' xmlns='http://www.w3.org/2000/svg' preserveAspectRatio='none'%3E%3Cpath d='M0 80 Q 300 30 600 80 T 1200 80' stroke='%236366f1' stroke-width='2' stroke-linecap='square'/%3E%3C/svg%3E");
      background-size: 50% 100%;
      animation: wave-slide 12s linear infinite;
      z-index: 1;
      filter: drop-shadow(0 0 6px rgba(99, 102, 241, 0.6));
      opacity: 0.6;
    }

    /* Use exact pixel translation if percentage causes subpixel gaps, or ensure SVG fills tile perfectly */
    @keyframes wave-slide {
      0% { background-position-x: 0; }
      100% { background-position-x: -1200px; } /* Must match viewbox width scale? No, background-size is 50% (which creates tiles). */
    }
    
    /* Re-override animation for cleaner loop logic with percentage */
    @keyframes wave-slide {
      0% { background-position-x: 0; }
      100% { background-position-x: 100%; } /* 100% of the element width? No. */
      /* Improved Loop Strategy: Move by the size of one tile. 
         background-size: 50% 100% means the tile width is 50% of container.
         Ideally, move by 50%? Or 100%? 
         If we use standard translateX on a big div it's easier.
         Let's convert back to transform based animation which is smoother. */
    }
    
    /* Force transform-based animation for perf and seamlessness */
    .wave1, .wave2, .wave3 {
      background-repeat: repeat-x;
      width: 200%; /* 2x screen width */
      left: 0;
      /* Reset background position */
      background-position: 0 0; 
      /* Ensure background-size matches the wave width logic. 
         If element is 200% wide, and background-size is 50% 100%, 
         then one tile is 50% of... 200%? = 100% screen width? 
         Let's make background-size 50vw wide explicitly? No.
         
         Let's try fixed size in pixels for robustness or keep previous transform logic but fix SVG.
         The previous SVG had gap likely because start/end didn't match perfectly in derivative or stroke-cap.
      */
      background-size: 50% 100%; 
    }
    
    @keyframes wave-slide {
      0% { transform: translateX(0); }
      100% { transform: translateX(-50%); } /* Shift by half (one full repeating pattern) */
    }

    /* MIC BUTTON WRAPPER */
    .mic-wrapper {
      position: relative;
      z-index: 10;
      pointer-events: auto;
    }

    .mic-btn {
      width: 64px; height: 64px;
      border-radius: 50%;
      background: rgba(15, 23, 42, 0.9);
      border: 1px solid rgba(255, 255, 255, 0.15);
      backdrop-filter: blur(10px);
      color: #94a3b8;
      display: grid; place-items: center;
      cursor: pointer;
      transition: all 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
      box-shadow: 0 10px 25px rgba(0, 0, 0, 0.3);
      position: relative;
      z-index: 10;
    }

    .mic-btn:hover {
      transform: scale(1.1) translateY(-4px);
      background: rgba(30, 41, 59, 0.95);
      color: #fff;
      box-shadow: 0 15px 35px rgba(0, 0, 0, 0.4);
    }

    .mic-btn.listening {
      background: linear-gradient(135deg, #0ea5e9, #3b82f6);
      color: white;
      border-color: #38bdf8;
      box-shadow: 0 0 40px rgba(14, 165, 233, 0.5);
      animation: pulse-btn 2s infinite;
    }
    @keyframes pulse-btn { 0% { transform: scale(1); } 50% { transform: scale(1.05); box-shadow: 0 0 60px rgba(14, 165, 233, 0.7); } 100% { transform: scale(1); } }

    .pulse-ring {
      position: absolute; top: 50%; left: 50%;
      transform: translate(-50%, -50%);
      width: 100%; height: 100%;
      border-radius: 50%;
      border: 2px solid #0ea5e9;
      animation: ripple 2s infinite;
      z-index: 0;
      opacity: 0;
    }
    @keyframes ripple { 0% { width: 100%; height: 100%; opacity: 0.8; } 100% { width: 250%; height: 250%; opacity: 0; } }

    .mic-icon { width: 28px; height: 28px; stroke: currentColor; stroke-width: 2; fill: none; stroke-linecap: round; stroke-linejoin: round; }

    /* STATUS TEXT */
    .status-text {
      position: absolute;
      bottom: 100px;
      background: rgba(15, 23, 42, 0.8);
      padding: 8px 16px;
      border-radius: 24px;
      color: #e2e8f0;
      font-size: 0.9rem;
      backdrop-filter: blur(12px);
      border: 1px solid rgba(255,255,255,0.1);
      box-shadow: 0 4px 15px rgba(0,0,0,0.2);
      animation: float-up 0.3s ease-out;
      z-index: 10;
    }
    @keyframes float-up { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }

    /* LIGHT MODE */
    :host-context(.cyber-shell[data-theme='light']) .mic-btn {
      background: #fff;
      color: #334155;
      border-color: #cbd5e1;
      box-shadow: 0 10px 25px rgba(0,0,0,0.1);
    }
    :host-context(.cyber-shell[data-theme='light']) .mic-btn.listening {
      background: linear-gradient(135deg, #0ea5e9, #06b6d4);
      color: #fff;
    }
    :host-context(.cyber-shell[data-theme='light']) .status-text {
      background: rgba(255, 255, 255, 0.9);
      color: #0f172a;
      border-color: #cbd5e1;
    }

    /* Condition: Hide Voice Assistant in Room Details */
    :host-context(body.hide-voice-assistant) {
      display: none !important;
    }
  `]
})
export class VoiceAssistantComponent implements OnDestroy {
  isListening = signal(false);
  transcript = signal('');

  private recognition: any;
  private router = inject(Router);
  private ngZone = inject(NgZone);

  constructor() {
    this.initSpeechRecognition();
  }

  private initSpeechRecognition() {
    if ('webkitSpeechRecognition' in window) {
      // @ts-ignore
      this.recognition = new webkitSpeechRecognition();
      this.recognition.continuous = false;
      this.recognition.interimResults = true;
      this.recognition.lang = 'tr-TR';

      this.recognition.onstart = () => {
        this.ngZone.run(() => this.isListening.set(true));
      };

      this.recognition.onend = () => {
        this.ngZone.run(() => {
          this.isListening.set(false);
          this.processCommand(this.transcript());
          // Auto-clear transcript after a delay
          setTimeout(() => this.transcript.set(''), 2000);
        });
      };

      this.recognition.onresult = (event: any) => {
        const t = Array.from(event.results)
          .map((result: any) => result[0])
          .map((result: any) => result.transcript)
          .join('');
        this.ngZone.run(() => this.transcript.set(t));
      };
    } else {
      console.warn('Speech recognition not supported in this browser.');
    }
  }

  toggleListening() {
    if (this.isListening()) {
      this.recognition?.stop();
    } else {
      this.transcript.set('');
      this.recognition?.start();
    }
  }

  private processCommand(cmd: string) {
    if (!cmd) return;
    const lowerCmd = cmd.toLowerCase();

    // Simple Command Map (KISS)
    if (lowerCmd.includes('salon')) this.nav('scenes');
    else if (lowerCmd.includes('mutfak')) this.nav('devices'); // Example mapping
    else if (lowerCmd.includes('güvenlik') || lowerCmd.includes('security')) this.nav('security');
    else if (lowerCmd.includes('ayarlar') || lowerCmd.includes('settings')) this.nav('profile');
    else if (lowerCmd.includes('ana sayfa') || lowerCmd.includes('home')) this.nav('home');
  }

  private nav(path: string) {
    // Navigate relative to current role if possible, or assume defaults
    // Since we don't injecting AuthService here to keep it simple, we'll try to detect or just use common paths.
    // Ideally we should know the role. For now, let's assume 'Admin' or existing URL structure.

    // Better approach: Get current root (e.g., /Admin or /User) from router url
    const currentUrl = this.router.url;
    const root = currentUrl.split('/')[1] || 'Admin'; // Default to Admin if not found

    this.router.navigate([`/${root}/${path}`]);
  }

  ngOnDestroy() {
    this.recognition?.stop();
  }
}
