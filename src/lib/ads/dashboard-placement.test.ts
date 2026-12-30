import { describe, expect, it } from 'vitest';
import { shouldShowDashboardStoreAd } from './dashboard-placement';

describe('dashboard store placement', () => {
  it.each([
    '/diagnostic', '/dashboard/analytics', '/practice', '/mcq', '/mcq/session',
    '/competitions/event/play', '/resource-quiz/library/resource', '/resource-test-builder/library/resource',
    '/study', '/study/physics/chapter-1', '/syllabus', '/full-test', '/guess-paper',
    '/library-other', '/past-papers/physics/chapter-1/paper-1', '/flashcards/deck/study',
    '/class-library/9/physics/mcqs', '/university-hub/bs/year1/course/practice/mcq',
    '/notes', '/settings', '/teacher', '/subscription',
  ])('adds a shared store ad at %s', (route) => {
    expect(shouldShowDashboardStoreAd(route)).toBe(true);
  });

  it.each([
    '/ai-tutor', '/ai-tutor/', '/dashboard', '/dashboard/', '/flashcards', '/library', '/library/physics',
    '/library/physics/chapter-1', '/library/physics/chapter-1/mcqs', '/library/physics/books/book',
    '/past-papers', '/past-papers/physics', '/past-papers/physics/chapter-1',
    '/class-library/9/physics/resources/notes', '/university-hub/bs/year1/course/resources/notes',
    '/teacher/tests', '/settings/delete-account', '/school-admin/invoices', '/institution-plan-setup', '/',
  ])('preserves route-owned ads or avoids sensitive flows at %s', (route) => {
    expect(shouldShowDashboardStoreAd(route)).toBe(false);
  });

  it('does not render without a known dashboard path', () => {
    expect(shouldShowDashboardStoreAd(null)).toBe(false);
    expect(shouldShowDashboardStoreAd('')).toBe(false);
  });
});
