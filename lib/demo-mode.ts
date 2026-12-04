import { requireApi } from '@/lib/session';

export function demoModeEnabled(): boolean {
  return process.env.SWAST_DEMO_MODE === 'on'
}

export async function demoAdminSession() {
  const { session, reason } = await requireApi(['ADMIN'])
  if (!session) return null
  return session
}