import type { Profile } from '@sagax/shared';
import { CodedError } from '../../core/errors.ts';
import type { AuthUser, IdentityContext } from './types.ts';

/** First launch: the app signed in anonymously; we keep a profile for that user. */
export async function ensureProfile(ctx: IdentityContext, user: AuthUser): Promise<Profile> {
  const existing = await ctx.profiles.get(user.id);
  if (existing) return existing;
  const profile: Profile = {
    userId: user.id,
    isAnonymous: user.isAnonymous,
    providers: user.providers,
    createdAt: ctx.now().toISOString(),
    linkedAt: user.isAnonymous ? null : ctx.now().toISOString(),
  };
  await ctx.profiles.save(profile);
  return profile;
}

/**
 * Called after the app linked Apple / Google / e-mail with Supabase Auth.
 * Linking keeps the same user id, so every module's data stays attached: nothing to migrate.
 */
export async function syncLinkedAccount(ctx: IdentityContext, user: AuthUser): Promise<Profile> {
  if (user.isAnonymous)
    throw new CodedError('back.identity.not_linked', 'Account is not linked yet');
  const profile = await ensureProfile(ctx, { ...user, isAnonymous: true, providers: [] });
  if (!profile.isAnonymous && sameProviders(profile.providers, user.providers)) return profile;

  const wasAnonymous = profile.isAnonymous;
  const updated: Profile = {
    ...profile,
    isAnonymous: false,
    providers: user.providers,
    linkedAt: profile.linkedAt ?? ctx.now().toISOString(),
  };
  await ctx.profiles.save(updated);

  if (wasAnonymous) {
    const provider = user.providers[0] ?? 'email';
    await ctx.bus.publish({ type: 'identity.linked', userId: user.id, provider });
    ctx.tracer.track('signup', { provider });
  }
  return updated;
}

/** Required by Apple. Auth first: if it fails, nothing is lost. */
export async function deleteAccount(ctx: IdentityContext, userId: string): Promise<void> {
  await ctx.auth.deleteUser(userId);
  await ctx.profiles.delete(userId);
  await ctx.bus.publish({ type: 'identity.deleted', userId });
  ctx.tracer.track('account_deleted');
}

const sameProviders = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((p) => b.includes(p));
