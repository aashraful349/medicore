import { randomBytes } from 'node:crypto';
import type { Prisma } from '@prisma/client';

export interface OnlinePaymentIntentInput {
  invoiceId: string;
  invoiceNumber: string;
  amount: Prisma.Decimal;
  currency: string;
  idempotencyKey: string;
  simulateFailure?: boolean | undefined;
}

export interface OnlinePaymentGatewayResult {
  status: 'SUCCEEDED' | 'FAILED';
  gatewayReference: string;
  processedAt: Date;
  failureReason?: string;
}

export interface OnlineRefundInput {
  paymentReference: string;
  amount: Prisma.Decimal;
  currency: string;
  reason: string;
}

export interface OnlineRefundGatewayResult {
  status: 'PROCESSED' | 'FAILED';
  refundReference: string;
  processedAt: Date;
}

/**
 * Modular payment gateway abstraction so real providers (Stripe, SSLCommerz, etc.)
 * can be plugged in without changing billing business logic.
 */
export interface PaymentGatewayProvider {
  chargeOnline(input: OnlinePaymentIntentInput): Promise<OnlinePaymentGatewayResult>;
  refundOnline(input: OnlineRefundInput): Promise<OnlineRefundGatewayResult>;
}

/**
 * Development-only simulated online payment gateway.
 * Never collects or stores sensitive card PAN/CVV data.
 */
export class SimulatedPaymentGateway implements PaymentGatewayProvider {
  async chargeOnline(input: OnlinePaymentIntentInput): Promise<OnlinePaymentGatewayResult> {
    const suffix = randomBytes(4).toString('hex').toUpperCase();
    const gatewayReference = `SIM-PAY-${suffix}`;

    if (input.simulateFailure) {
      return {
        status: 'FAILED',
        gatewayReference,
        processedAt: new Date(),
        failureReason: 'Simulated gateway declined transaction',
      };
    }

    return {
      status: 'SUCCEEDED',
      gatewayReference,
      processedAt: new Date(),
    };
  }

  async refundOnline(_input: OnlineRefundInput): Promise<OnlineRefundGatewayResult> {
    const suffix = randomBytes(4).toString('hex').toUpperCase();
    return {
      status: 'PROCESSED',
      refundReference: `SIM-RFD-${suffix}`,
      processedAt: new Date(),
    };
  }
}

export const paymentGateway: PaymentGatewayProvider = new SimulatedPaymentGateway();
