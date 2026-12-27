/**
 * Provider-independent payment gateway adapter interface.
 * Concrete Razorpay integration will be added in Phase 3 without changing billing logic.
 */
export interface CreatePaymentOrderInput {
  invoiceId: string;
  amountMinorUnits: number;
  currencyCode: string;
  idempotencyKey: string;
  customerEmail?: string;
  customerPhone?: string;
}

export interface PaymentOrderResult {
  providerOrderId: string;
  amountMinorUnits: number;
  currencyCode: string;
  status: "created" | "failed";
}

export interface VerifyPaymentInput {
  providerOrderId: string;
  providerPaymentId: string;
  signature: string;
}

export interface PaymentProvider {
  readonly name: string;
  createOrder(input: CreatePaymentOrderInput): Promise<PaymentOrderResult>;
  verifySignature(input: VerifyPaymentInput): Promise<boolean>;
}
