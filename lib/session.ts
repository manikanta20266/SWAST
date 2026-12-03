import { getServerSession } from 'next-auth';
import { redirect } from 'next/navigation';
import { authOptions, type StaffRole } from './auth';

export async function getStaffSession() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id || !session.user.role) return null;
  return session;
}

/** Server-component guard: redirect staff without the right role. */
export async function requirePage(roles: StaffRole[]) {
  const session = await getStaffSession();
  if (!session) redirect('/login');
  if (!roles.includes(session.user.role as StaffRole)) redirect('/login?error=role');
  return session;
}

/** API guard: returns the session or null (caller returns 401/403). */
export async function requireApi(roles: StaffRole[]) {
  const session = await getStaffSession();
  if (!session) return { session: null, reason: 'unauthorized' as const };
  if (!roles.includes(session.user.role as StaffRole)) return { session: null, reason: 'forbidden' as const };
  return { session, reason: null };
}
