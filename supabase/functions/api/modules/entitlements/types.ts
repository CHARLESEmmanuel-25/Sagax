export interface EntitlementsStore {
  /** End of the paid period, null if never Premium. Written later by the in-app purchase flow. */
  getPremiumUntil(userId: string): Promise<string | null>;
  getFullTestsUsed(userId: string, week: string): Promise<number>;
  incrementFullTests(userId: string, week: string): Promise<void>;
}
