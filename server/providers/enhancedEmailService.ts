import { EmailProviderManager } from './providerManager';
import { EmailProviderConfig } from './config';
import { EmailMessage, EmailSendResult } from './types';
import { approvalEmail, verificationEmail, welcomeEmail } from '../../shared/accountEmails';

export class EnhancedEmailService {
  private manager: EmailProviderManager;
  private config: ReturnType<typeof EmailProviderConfig.getEnvironmentConfig>;

  constructor() {
    this.config = EmailProviderConfig.getEnvironmentConfig();
    this.manager = new EmailProviderManager();
    this.initializeProviders();
  }

  private initializeProviders(): void {
    const configs = EmailProviderConfig.loadConfigs();
    
    console.log(`[EnhancedEmailService] Initializing ${configs.length} email providers`);
    
    for (const config of configs) {
      try {
        this.manager.registerProvider(config);
        console.log(`[EnhancedEmailService] ✅ Registered provider: ${config.name} (${config.id})`);
      } catch (error) {
        console.error(`[EnhancedEmailService] ❌ Failed to register provider ${config.id}:`, error);
      }
    }

    const enabledProviders = this.manager.getProviders();
    console.log(`[EnhancedEmailService] ${enabledProviders.length} providers enabled and ready`);
  }

  sendAccountNotification(
    email: string,
    subject: string,
    content: Pick<EmailMessage, 'html' | 'attachments'> & { text: string },
    metadata: EmailMessage['metadata'],
  ): Promise<EmailSendResult> {
    return this.manager.sendEmail({
      to: [email],
      from: this.config.fromEmail,
      subject,
      ...content,
      metadata,
    });
  }

  async sendVerificationEmail(
    email: string, 
    verificationToken: string, 
    firstName?: string
  ): Promise<EmailSendResult> {
    const verificationUrl = `${this.config.baseUrl}/verify-email?token=${encodeURIComponent(verificationToken)}`;
    const displayName = firstName ? ` ${firstName}` : '';

    return this.sendAccountNotification(
      email,
      `Welcome to ${this.config.appName} - Please verify your email`,
      verificationEmail(displayName, verificationUrl, this.config.appName),
      { type: 'verification', userId: email, verificationToken },
    );
  }

  async sendWelcomeEmail(
    email: string, 
    firstName?: string
  ): Promise<EmailSendResult> {
    const displayName = firstName ? ` ${firstName}` : '';

    return this.sendAccountNotification(
      email,
      `Welcome to ${this.config.appName}!`,
      welcomeEmail(displayName, this.config.baseUrl, this.config.appName),
      { type: 'welcome', userId: email },
    );
  }

  async sendReviewerApprovalEmail(
    email: string, 
    approveUrl: string, 
    subject?: string,
    emailData?: any
  ): Promise<EmailSendResult> {
    const finalSubject = subject || 'Review required: Email campaign';

    return this.sendAccountNotification(
      email,
      finalSubject,
      approvalEmail(approveUrl, this.config.appName, finalSubject, emailData?.content),
      { type: 'approval', approveUrl, originalSubject: subject },
    );
  }

  async sendCustomEmail(
    to: string | string[],
    subject: string,
    html: string,
    options: {
      tenantId?: string;
      text?: string;
      from?: string;
      replyTo?: string;
      preferredProvider?: string;
      headers?: Record<string, string>;
      metadata?: Record<string, any>;
      tags?: Array<{ name: string; value: string }>;
    } = {}
  ): Promise<EmailSendResult> {
    const recipients = Array.isArray(to) ? to : [to];
    
    const message: EmailMessage = {
      to: recipients,
      tenantId: options.tenantId,
      from: options.from || this.config.fromEmail,
      subject,
      html,
      text: options.text,
      headers: options.headers,
      replyTo: options.replyTo,
      tags: options.tags,
      metadata: {
        type: 'custom',
        ...options.metadata
      }
    };

    return await this.manager.sendEmail(message, options.preferredProvider);
  }

  // Health check and status methods
  async healthCheck(): Promise<{ healthy: boolean; providers: Record<string, boolean> }> {
    const providerHealth = await this.manager.healthCheck();
    const healthy = Object.values(providerHealth).some(status => status);
    
    return { healthy, providers: providerHealth };
  }

  getStatus() {
    return {
      service: 'enhanced',
      config: this.config,
      ...this.manager.getStatus()
    };
  }

  // Graceful shutdown
  shutdown(): void {
    console.log('[EnhancedEmailService] Shutting down...');
    this.manager.stop();
  }
}
