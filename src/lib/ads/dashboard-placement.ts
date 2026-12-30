/** Pages that already own a store slot keep their existing, more contextual placement.
 * The fallback placement is shared by every other authenticated DashboardShell route, including
 * Diagnostic Test. It is intentionally after the page, never over the actual test controls.
 */
export function shouldShowDashboardStoreAd(pathname: string | null): boolean {
  if (!pathname || !pathname.startsWith('/')) return false;
  const parts = pathname.split('/').filter(Boolean);
  if (!parts.length) return false;
  const route = `/${parts.join('/')}`;

  // Preserve the dashboard's existing inline ad, and the contextual Library/Past Papers cards.
  if (route === '/dashboard' || route === '/flashcards' || route === '/ai-tutor') return false;
  if (parts[0] === 'library') return false;
  if (parts[0] === 'past-papers' && parts.length <= 3) return false;
  if (parts[0] === 'class-library' && parts.length === 5 && parts[3] === 'resources') return false;
  if (parts[0] === 'university-hub' && parts.length === 6 && parts[4] === 'resources') return false;

  // Test Paper Studio already has a distinct first-party store-ad sequence. Do not introduce a
  // second ad there or affect institution-management/account-removal workflows.
  if (route === '/teacher/tests' || route === '/settings/delete-account' || parts[0] === 'school-admin' || parts[0] === 'institution-plan-setup') return false;

  return true;
}
