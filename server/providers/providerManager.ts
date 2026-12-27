import { customerBackend, mailBackend } from '../../shared/mail/backend';
import { EmailProvider, EmailMessage, EmailSendResult, ProviderConfig } from './types';
import { DeliveryProvider } from './deliveryProvider';

export class EmailProviderManager {
  private customerTransport?: DeliveryProvider;
  private providers: Map<string, EmailProvider> = new Map();

  constructor() {
    console.log('[ProviderManager] Initialized (queue processing handled by Trigger.dev)');
  }

  // Register a provider
  registerProvider(config: ProviderConfig): void {
    if (config.name.toLowerCase() !== mailBackend().name) {
      throw new Error(`Unsupported provider: ${config.name}`);
    }
    const provider = new DeliveryProvider(config);
    this.providers.set(config.id, provider);
    console.log(`[ProviderManager] Registered provider: ${config.name} (${config.id})`);
  }

  // Remove a provider
  unregisterProvider(providerId: string): void {
    if (this.providers.delete(providerId)) {
      console.log(`[ProviderManager] Unregistered provider: ${providerId}`);
    }
  }

  // Get all providers sorted by priority
  getProviders(): EmailProvider[] {
    return Array.from(this.providers.values())
      .filter(provider => provider.isEnabled())
      .sort((a, b) => a.getPriority() - b.getPriority());
  }

  // Get a specific provider
  getProvider(providerId: string): EmailProvider | undefined {
    return this.providers.get(providerId);
  }

  // Send email using the best available provider
  async sendEmail(message: EmailMessage, preferredProviderId?: string): Promise<EmailSendResult> {
    console.log(`[ProviderManager] Sending email`, {
      to: message.to,
      subject: message.subject,
      preferredProvider: preferredProviderId
    });

    // Give customer traffic its own credentials, retry policy and rate limiter.
    // Never register this as a selectable transport for product messages.
    if (message.tenantId) {
      const name = customerBackend().name;
      if (this.customerTransport?.getName() !== name) {
        this.customerTransport = new DeliveryProvider({
          id: name + '-primary', name, priority: 1, enabled: true,
          credentials: {}, rateLimit: { requestsPerSecond: 2, burstSize: 2 },
        });
      }
      return this.attemptSend(this.customerTransport, message);
    }

    // Only one authenticated transport. Let its retry policy handle transient failures.
    const enabled = this.getProviders();
    const provider = enabled.find(item => item.getId() === preferredProviderId) ?? enabled[0];
    if (!provider) {
      return { success: false, providerId: 'none', timestamp: new Date(), error: 'No email provider available' };
    }
    return this.attemptSend(provider, message);
  }

  // Attempt to send email with a specific provider
  private async attemptSend(provider: EmailProvider, message: EmailMessage): Promise<EmailSendResult> {
    // Check if provider can send now (rate limiting)
    if (!provider.canSendNow()) {
      const nextAvailable = provider.getNextAvailableTime();
      const waitTime = nextAvailable.getTime() - Date.now();

      if (waitTime > 5000) { // If we need to wait more than 5 seconds, skip this provider
        return {
          success: false,
          providerId: provider.getId(),
          timestamp: new Date(),
          error: `Rate limited, next available in ${Math.round(waitTime / 1000)}s`
        };
      }

      // Wait for a short time if the delay is reasonable
      console.log(`[ProviderManager] Waiting ${waitTime}ms for rate limit`);
      await new Promise(resolve => setTimeout(resolve, waitTime));
    }

    return await provider.sendEmail(message);
  }

  // Stop and cleanup
  stop(): void {
    console.log('[ProviderManager] Stopped');
  }

  // Get manager status
  getStatus() {
    const providerStatuses = Array.from(this.providers.values()).map(provider => {
      if (typeof (provider as any).getStatus === 'function') {
        return (provider as any).getStatus();
      }
      return {
        providerId: provider.getId(),
        name: provider.getName(),
        enabled: provider.isEnabled(),
        priority: provider.getPriority(),
        canSendNow: provider.canSendNow()
      };
    });

    return {
      providers: providerStatuses
    };
  }

  // Health check for all providers
  async healthCheck(): Promise<{ [providerId: string]: boolean }> {
    const results: { [providerId: string]: boolean } = {};

    for (const provider of Array.from(this.providers.values())) {
      try {
        if (typeof (provider as any).healthCheck === 'function') {
          results[provider.getId()] = await (provider as any).healthCheck();
        } else {
          results[provider.getId()] = provider.isEnabled();
        }
      } catch (error) {
        console.error(`[ProviderManager] Health check failed for ${provider.getId()}:`, error);
        results[provider.getId()] = false;
      }
    }

    return results;
  }

}