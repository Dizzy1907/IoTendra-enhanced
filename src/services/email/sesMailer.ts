import { SESv2Client, SendEmailCommand } from '@aws-sdk/client-sesv2';

interface EmailConfig {
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  fromEmail: string;
}

class SESMailer {
  private client: SESv2Client;
  private fromEmail: string;

  constructor(config: EmailConfig) {
    this.client = new SESv2Client({
      region: config.region,
      credentials: {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
      },
    });
    this.fromEmail = config.fromEmail;
  }

  async sendVerificationEmail(to: string, code: string): Promise<void> {
    try {
      const command = new SendEmailCommand({
        FromEmailAddress: this.fromEmail,
        Destination: {
          ToAddresses: [to],
        },
        Content: {
          Simple: {
            Subject: {
              Data: 'IoTendra Email Verification',
            },
            Body: {
              Text: {
                Data: `Your email verification code is: ${code}\n\nThis code expires in 10 minutes.`,
              },
            },
          },
        },
      });

      await this.client.send(command);
      console.log(`Verification email sent successfully to ${to}`);
    } catch (error) {
      console.error(`Failed to send verification email to ${to}:`, {
        error: error instanceof Error ? error.message : 'Unknown error',
        recipient: to,
      });
      throw error;
    }
  }
}

// Factory function
export function createSESMailer(): SESMailer {
  const config: EmailConfig = {
    region: process.env.AWS_REGION || 'us-east-1',
    accessKeyId: process.env.AWS_ACCESS_KEY_ID || '',
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || '',
    fromEmail: process.env.SES_FROM_EMAIL || '',
  };

  return new SESMailer(config);
}

export default SESMailer;