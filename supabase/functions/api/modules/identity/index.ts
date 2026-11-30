export { createIdentityHttp } from './http.ts';
export { createSupabaseIdentity } from './supabase.ts';
export { deleteAccount, ensureProfile, syncLinkedAccount } from './service.ts';
export type { AuthGateway, AuthUser, IdentityDeps, ProfileStore } from './types.ts';
