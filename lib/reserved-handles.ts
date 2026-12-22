export const RESERVED_HANDLES = new Set([
  'dashboard',
  'messages',
  'notifications',
  'profile',
  'portfolio',
  'jobs',
  'deals',
  'billing',
  'live-campaigns',
  'search',
  'settings',
  'explore',
  'creators',
  'brands',
  'blog',
  'resources',
  'platform',
  'login',
  'signup',
  'onboarding',
  'ops',
  'ed',
  'auth',
  'api',
])

export function normalizeHandleInput(value: string) {
  return value.trim().replace(/^@+/, '').toLowerCase()
}

export function isReservedHandle(value: string) {
  return RESERVED_HANDLES.has(normalizeHandleInput(value))
}
