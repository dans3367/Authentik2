import { accountAppName } from "../shared/taskyEmail";
import { mailBackend } from '../shared/mail/backend';
import { sendVerifiedEmail } from '../shared/resendDelivery';
import { EnhancedEmailService } from './providers/enhancedEmailService';
import { approvalEmailHtml, verificationEmailHtml, verificationEmailText, welcomeEmailHtml, welcomeEmailText } from '../shared/accountEmails';

// Initialize enhanced email service
const enhancedEmailService = new EnhancedEmailService();

// Export enhanced service for use in other modules
export { enhancedEmailService };

export class EmailService {
  private fromEmail = process.env.FROM_EMAIL || 'noreply@zendwise.com';
  private appName = accountAppName();
  private baseUrl = process.env.BASE_URL || 'http://localhost:5002';
  private useEnhanced = process.env.USE_ENHANCED_EMAIL !== 'false'; // Default to true

  async sendVerificationEmail(email: string, verificationToken: string, firstName?: string) {
    if (this.useEnhanced) {
      const result = await enhancedEmailService.sendVerificationEmail(email, verificationToken, firstName);
      if (!result.success) throw new Error(result.error || "Email delivery failed");
      return { id: result.messageId, ...result };
    }

    // Legacy service implementation
    const verificationUrl = `${this.baseUrl}/verify-email?token=${encodeURIComponent(verificationToken)}`;
    const displayName = firstName ? ` ${firstName}` : '';

    try {
      console.log('[EmailService] Using legacy email service for verification email');
      const { data, error } = await sendVerifiedEmail({
        from: this.fromEmail,
        to: [email],
        subject: `Welcome to ${this.appName} - Please verify your email`,
        text: verificationEmailText(displayName, verificationUrl, this.appName),
        html: verificationEmailHtml(displayName, verificationUrl, this.appName),
      });

      if (error) {
        console.error('Failed to send verification email:', error);
        throw new Error('Failed to send verification email');
      }

      console.log('Verification email sent successfully:', data);
      return data;
    } catch (error) {
      console.error('Email service error:', error);
      throw error;
    }
  }

  async sendReviewerApprovalEmail(email: string, approveUrl: string, subject?: string, emailData?: any) {
    if (this.useEnhanced) {
      const result = await enhancedEmailService.sendReviewerApprovalEmail(email, approveUrl, subject, emailData);
      if (!result.success) throw new Error(result.error || "Email delivery failed");
      return { id: result.messageId, ...result };
    }

    // Legacy service implementation
    const finalSubject = subject || `Review required: Email campaign`;
    try {
      console.log('[EmailService] Using legacy email service for approval email');
      const { data, error } = await sendVerifiedEmail({
        from: this.fromEmail,
        to: [email],
        subject: finalSubject,
        html: approvalEmailHtml(approveUrl, this.appName, finalSubject, emailData?.content),
      });

      if (error) {
        console.error('Failed to send reviewer approval email:', error);
        throw new Error('Failed to send reviewer approval email');
      }

      console.log('Reviewer approval email sent successfully:', data);
      return data;
    } catch (error) {
      console.error('Email service error (approval):', error);
      throw error;
    }
  }

  async sendWelcomeEmail(email: string, firstName?: string) {
    if (this.useEnhanced) {
      const result = await enhancedEmailService.sendWelcomeEmail(email, firstName);
      if (!result.success) throw new Error(result.error || "Email delivery failed");
      return { id: result.messageId, ...result };
    }

    // Legacy service implementation
    const displayName = firstName ? ` ${firstName}` : '';

    try {
      console.log('[EmailService] Using legacy email service for welcome email');
      const { data, error } = await sendVerifiedEmail({
        from: this.fromEmail,
        to: [email],
        subject: `Welcome to ${this.appName}! Your account is now verified`,
        text: welcomeEmailText(displayName, this.baseUrl, this.appName),
        html: welcomeEmailHtml(displayName, this.baseUrl, this.appName),
      });

      if (error) {
        console.error('Failed to send welcome email:', error);
        throw new Error('Failed to send welcome email');
      }

      console.log('Welcome email sent successfully:', data);
      return data;
    } catch (error) {
      console.error('Email service error:', error);
      throw error;
    }
  }

  // Additional methods for the enhanced service integration
  async getSystemStatus() {
    if (this.useEnhanced) {
      return await enhancedEmailService.getStatus();
    }
    return {
      service: 'legacy',
      provider: mailBackend().name,
      enabled: !!(await enhancedEmailService.healthCheck()).healthy
    };
  }

  async getHealthCheck() {
    return enhancedEmailService.healthCheck();
  }

  async sendCustomEmail(to: string | string[], subject: string, html: string, options: any = {}) {
    if (this.useEnhanced || options.tenantId) {
      const result = await enhancedEmailService.sendCustomEmail(to, subject, html, options);
      if (!result.success) throw new Error(result.error || "Email delivery failed");
      return result;
    }

    // Legacy implementation
    const recipients = Array.isArray(to) ? to : [to];
    try {
      console.log('[EmailService] Using legacy email service for custom email');
      const { data, error } = await sendVerifiedEmail({
        from: options.from || this.fromEmail,
        to: recipients,
        subject,
        html,
        text: options.text,
        headers: options.headers,
        replyTo: options.replyTo,
        ...(options.tags && Array.isArray(options.tags) && options.tags.length > 0 && { tags: options.tags }),
      });

      if (error) {
        throw new Error(`Failed to send email: ${error.message}`);
      }

      return { id: data?.id, success: true };
    } catch (error) {
      console.error('Legacy email send error:', error);
      throw error;
    }
  }

  cleanup(olderThanHours?: number) {
    // Queue cleanup removed - email processing handled by Trigger.dev
    console.log('[EmailService] cleanup() called but queue processing is now handled by Trigger.dev');
  }

  shutdown() {
    if (this.useEnhanced) {
      enhancedEmailService.shutdown();
    }
  }
}

export const emailService = new EmailService();