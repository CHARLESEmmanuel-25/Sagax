import type { PremiumUpdate } from './revenuecat.ts';

export type PremiumRecord = { premiumUntil: string; isTrial: boolean };

export interface EntitlementsStore {
  getPremium(userId: string): Promise<PremiumRecord | null>;
  /** false when a newer event was already applied (RevenueCat may deliver out of order). */
  setPremium(userId: string, update: PremiumUpdate): Promise<boolean>;
  getFullTestsUsed(userId: string, week: string): Promise<number>;
  incrementFullTests(userId: string, week: string): Promise<void>;
}
