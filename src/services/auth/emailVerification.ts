import crypto from 'crypto';

interface VerificationCode {
  userId: string;
  codeHash: string;
  expiresAt: Date;
  attempts: number;
}

// Mock DB - replace with actual DB layer used in project
const verificationCodes = new Map<string, VerificationCode>();

export class EmailVerification {
  
  generateCode(): string {
    return Math.floor(100000 + Math.random() * 900000).toString();
  }

  hashCode(code: string): string {
    // Using same hash method as project (SHA256)
    return crypto.createHash('sha256').update(code).digest('base64');
  }

  verifyCode(code: string, hash: string): boolean {
    return this.hashCode(code) === hash;
  }

  async createOrReplaceCode(userId: string): Promise<string> {
    const code = this.generateCode();
    const codeHash = this.hashCode(code);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes
    
    verificationCodes.set(userId, {
      userId,
      codeHash,
      expiresAt,
      attempts: 0
    });

    return code;
  }

  async validateCode(userId: string, code: string): Promise<{ verified: boolean; message?: string }> {
    const record = verificationCodes.get(userId);
    
    if (!record) {
      return { verified: false, message: 'No verification code found' };
    }

    if (new Date() > record.expiresAt) {
      verificationCodes.delete(userId);
      return { verified: false, message: 'Code expired' };
    }

    if (record.attempts >= 5) {
      return { verified: false, message: 'Too many attempts' };
    }

    record.attempts++;

    if (!this.verifyCode(code, record.codeHash)) {
      return { verified: false, message: 'Invalid code' };
    }

    verificationCodes.delete(userId);
    return { verified: true };
  }
}

export default new EmailVerification();