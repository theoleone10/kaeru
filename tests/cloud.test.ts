import { shouldClearLink } from '@/sync/cloud';

jest.mock('@/auth/supabase', () => ({ supabase: null }));

describe('shouldClearLink', () => {
  it('returns true when transitioning from signed-in to signed-out', () => {
    expect(shouldClearLink('user-1', null)).toBe(true);
  });

  it('returns false on cold start before a session loads or while staying signed out', () => {
    expect(shouldClearLink(null, null)).toBe(false);
  });

  it('returns false on sign-in, same user, or switching directly between users', () => {
    expect(shouldClearLink(null, 'user-1')).toBe(false);
    expect(shouldClearLink('user-1', 'user-1')).toBe(false);
    expect(shouldClearLink('user-1', 'user-2')).toBe(false);
  });
});
