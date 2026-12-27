/**
 * Provider-independent messaging contract.
 *
 * IMPORTANT BUSINESS DECISION:
 * WhatsApp integration is intentionally NOT part of the current development scope.
 * Do not add WhatsApp SDKs, API credentials, or automation screens here.
 * Active notifications in AVENIQ SalonOS use in-app notifications (and optional email).
 */
export interface MessagePayload {
  recipientAddress: string;
  subject?: string;
  body: string;
  metadata?: Record<string, string>;
}

export interface MessageDeliveryResult {
  delivered: boolean;
  providerMessageId?: string;
  error?: string;
}

export interface MessagingProvider {
  readonly name: string;
  send(payload: MessagePayload): Promise<MessageDeliveryResult>;
}
