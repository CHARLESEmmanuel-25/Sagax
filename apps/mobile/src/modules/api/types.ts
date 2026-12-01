import type {
  AppError,
  CategoryStatsView,
  CompleteSessionRequest,
  CreateSessionRequest,
  CreateSessionResponse,
  EngagementView,
  Entitlements,
  ExplanationReadResponse,
  Focus,
  Profile,
  Readiness,
  SessionSummary,
  TestDateRequest,
  TestDateResponse,
} from '@sagax/shared';

/** The back as the app sees it. The time zone is added by the client, not by screens. */
export interface SagaxApi {
  getMe(): Promise<Profile>;
  linkAccount(): Promise<Profile>;
  deleteAccount(): Promise<void>;
  getEngagement(): Promise<EngagementView>;
  getEntitlements(): Promise<Entitlements>;
  getReadiness(): Promise<Readiness>;
  /** The categories the next daily session favours (home « Priorité »). */
  getFocus(): Promise<Focus>;
  /** Rate per category (Premium only: premium_required otherwise). */
  getStats(): Promise<CategoryStatsView>;
  setTestDate(request: Omit<TestDateRequest, 'timezone'>): Promise<TestDateResponse>;
  startSession(request: Omit<CreateSessionRequest, 'timezone'>): Promise<CreateSessionResponse>;
  completeSession(
    sessionId: string,
    request: Omit<CompleteSessionRequest, 'timezone'>,
  ): Promise<SessionSummary>;
  readExplanation(sessionId: string, questionId: string): Promise<ExplanationReadResponse>;
  /** A front error for the back's logs (errors module only; never goes through onFailure). */
  reportClientError(e: AppError): Promise<void>;
}
