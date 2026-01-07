import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ThemeService } from '../services/theme.service';
import { Router } from '@angular/router';
import { HttpClient, HttpClientModule } from '@angular/common/http';
import { AuthService } from '../services/auth.service';

@Component({
  selector: 'app-support',
  standalone: true,
  imports: [CommonModule, FormsModule, HttpClientModule],
  template: `
    <div class="cyber-shell" [attr.data-theme]="themeService.theme$ | async">
      <div class="support-container glass-panel">
        <header class="support-header">
          <button class="back-btn" (click)="goBack()">
            <svg viewBox="0 0 24 24"><path d="M19 12H5"/><path d="M12 19l-7-7 7-7"/></svg>
            Back
          </button>
          <h1>Technical Support</h1>
          <p class="subtitle">Open a new ticket and we'll get back to you via email.</p>
        </header>

        <div class="support-content">
          <div class="ticket-form">
            <div class="form-group">
              <label>Your Email Address</label>
              <input type="email" [(ngModel)]="userEmail" placeholder="Enter your email so we can reply">
            </div>

            <div class="form-group">
              <label>Subject / Title</label>
              <input type="text" [(ngModel)]="ticketTitle" placeholder="What is the issue about?">
            </div>
            
            <div class="form-group">
              <label>Message / Description</label>
              <textarea [(ngModel)]="ticketMessage" rows="8" placeholder="Please describe your issue in detail..."></textarea>
            </div>

            <div class="form-actions">
              <button class="send-btn" (click)="sendTicket()" [disabled]="!userEmail || !ticketTitle || !ticketMessage || isLoading">
                <svg *ngIf="!isLoading" viewBox="0 0 24 24"><path d="M22 2L11 13"/><path d="M22 2l-7 20-4-9-9-4 20-7z"/></svg>
                <span *ngIf="isLoading" class="spinner"></span>
                {{ isLoading ? 'Sending...' : 'Send Ticket' }}
              </button>
            </div>

            <div *ngIf="feedbackMsg" class="feedback-msg" [class.error]="feedbackType === 'error'">
              {{ feedbackMsg }}
            </div>
          </div>

          <div class="support-info">
            <div class="info-card">
              <h3>Support Email</h3>
              <p>iegecetinkaya1907&#64;gmail.com</p>
            </div>
            <div class="info-card">
              <h3>Response Time</h3>
              <p>Usually within 24 hours</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700&display=swap');
    
    .cyber-shell {
      min-height: 100vh;
      padding: 40px 20px;
      display: flex;
      justify-content: center;
      align-items: flex-start;
      font-family: 'Outfit', sans-serif;
    }

    .support-container {
      width: 100%;
      max-width: 900px;
      padding: 40px;
      border-radius: 24px;
      background: rgba(15, 23, 42, 0.6) !important;
      backdrop-filter: blur(20px) !important;
      border: 1px solid rgba(255, 255, 255, 0.1) !important;
      box-shadow: 0 20px 50px rgba(0, 0, 0, 0.3) !important;
    }

    .support-header {
      margin-bottom: 40px;
      position: relative;
    }

    .back-btn {
      display: flex;
      align-items: center;
      gap: 8px;
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid rgba(255, 255, 255, 0.1);
      color: #fff;
      padding: 8px 16px;
      border-radius: 12px;
      cursor: pointer;
      margin-bottom: 20px;
      transition: 0.2s;
    }

    .back-btn:hover {
      background: rgba(255, 255, 255, 0.1);
      transform: translateX(-5px);
    }

    .back-btn svg { width: 18px; height: 18px; stroke: currentColor; fill: none; stroke-width: 2; }

    h1 { font-size: 2.5rem; font-weight: 300; margin: 0; color: #fff; }
    .subtitle { color: #94a3b8; margin-top: 8px; }

    .support-content {
      display: grid;
      grid-template-columns: 1.5fr 1fr;
      gap: 40px;
    }

    @media (max-width: 768px) {
      .support-content { grid-template-columns: 1fr; }
    }

    .form-group {
      margin-bottom: 24px;
    }

    label {
      display: block;
      color: #3b82f6;
      font-size: 0.9rem;
      font-weight: 600;
      margin-bottom: 8px;
      text-transform: uppercase;
      letter-spacing: 1px;
    }

    input, textarea {
      width: 100%;
      padding: 16px;
      background: rgba(0, 0, 0, 0.2);
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 12px;
      color: #fff;
      font-family: inherit;
      font-size: 1rem;
      outline: none;
      transition: 0.2s;
    }

    input:focus, textarea:focus {
      border-color: #3b82f6;
      background: rgba(0, 0, 0, 0.3);
      box-shadow: 0 0 0 4px rgba(59, 130, 246, 0.1);
    }

    .send-btn {
      width: 100%;
      padding: 16px;
      background: linear-gradient(135deg, #3b82f6 0%, #2563eb 100%);
      color: #fff;
      border: none;
      border-radius: 12px;
      font-weight: 600;
      font-size: 1rem;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 10px;
      transition: 0.2s;
      box-shadow: 0 10px 20px rgba(37, 99, 235, 0.2);
    }

    .send-btn:hover:not(:disabled) {
      transform: translateY(-2px);
      box-shadow: 0 15px 30px rgba(37, 99, 235, 0.3);
    }

    .send-btn:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }

    .send-btn svg { width: 20px; height: 20px; stroke: currentColor; fill: none; stroke-width: 2; }

    .support-info {
      display: flex;
      flex-direction: column;
      gap: 20px;
    }

    .info-card {
      padding: 24px;
      background: rgba(255, 255, 255, 0.03);
      border-radius: 16px;
      border: 1px solid rgba(255, 255, 255, 0.05);
    }

    .info-card h3 {
      font-size: 0.8rem;
      text-transform: uppercase;
      color: #64748b;
      margin: 0 0 8px 0;
      letter-spacing: 1.5px;
    }

    .info-card p {
      font-size: 1.1rem;
      color: #f1f5f9;
      margin: 0;
      word-break: break-all;
    }

    .feedback-msg {
      margin-top: 20px;
      padding: 12px;
      border-radius: 8px;
      background: rgba(34, 197, 94, 0.1);
      color: #22c55e;
      text-align: center;
      font-weight: 500;
    }

    .feedback-msg.error {
      background: rgba(239, 68, 68, 0.1);
      color: #ef4444;
    }

    .spinner {
      width: 20px;
      height: 20px;
      border: 2px solid rgba(255, 255, 255, 0.3);
      border-top-color: #fff;
      border-radius: 50%;
      animation: spin 0.8s linear infinite;
    }

    @keyframes spin {
      to { transform: rotate(360deg); }
    }
  `]
})
export class SupportComponent implements OnInit {
  userEmail: string = '';
  ticketTitle: string = '';
  ticketMessage: string = '';
  isLoading: boolean = false;
  feedbackMsg: string | null = null;
  feedbackType: 'success' | 'error' = 'success';

  constructor(
    public themeService: ThemeService,
    private router: Router,
    private http: HttpClient,
    private authService: AuthService
  ) { }

  ngOnInit() {
    // Pre-fill email if user is logged in
    const currentUser = this.authService.currentUser;
    if (currentUser && currentUser.email) {
      this.userEmail = currentUser.email;
    }
  }

  sendTicket() {
    this.isLoading = true;
    this.feedbackMsg = null;

    const payload = {
      email: this.userEmail,
      title: this.ticketTitle,
      message: this.ticketMessage
    };

    this.http.post('http://localhost:5083/api/Support', payload).subscribe({
      next: () => {
        this.isLoading = false;
        this.feedbackType = 'success';
        this.feedbackMsg = 'Your support ticket has been sent! We will contact you soon.';
        // Reset message fields
        this.ticketTitle = '';
        this.ticketMessage = '';
      },
      error: (err) => {
        this.isLoading = false;
        this.feedbackType = 'error';
        this.feedbackMsg = 'Failed to send ticket. Please try again later.';
        console.error('Support ticket error:', err);
      }
    });
  }

  goBack() {
    window.history.back();
  }
}
