/**
 * Provider-independent email delivery interface.
 * Concrete email provider (e.g. Resend / Postmark / SMTP) will be wired in Phase 5.
 */
export interface EmailPayload {
  to: string;
  subject: string;
  text: string;
  html?: string;
  replyTo?: string;
}

export interface EmailDeliveryResult {
  sent: boolean;
  messageId?: string;
  error?: string;
}

export interface EmailProvider {
  readonly name: string;
  send(payload: EmailPayload): Promise<EmailDeliveryResult>;
}
