import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { DashboardSidebar } from '@/components/layout/DashboardSidebar';
import { ConversationSidebar } from '@/components/features/ai-tutor/ConversationSidebar';

const { auth } = vi.hoisted(() => ({ auth: { user: { role: 'student', educationLevel: 'school', fullName: 'Student' }, signOut: vi.fn() } }));
vi.mock('@/hooks/auth/useAuth', () => ({ useAuth: () => auth }));
vi.mock('next/navigation', () => ({
  usePathname: () => '/dashboard',
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock('@/components/features/support/SupportDonateWidget', () => ({ SupportDonateWidget: () => null }));
vi.mock('@/components/features/ai-selector/CreditBalancePill', () => ({ CreditBalancePill: () => null }));
vi.mock('@/store/chat.store', () => ({
  useChatStore: () => ({
    conversations: [], activeConversationId: null, createConversation: vi.fn(),
    setActiveConversation: vi.fn(), deleteConversation: vi.fn(),
  }),
}));

afterEach(cleanup);

describe('Study navigation without the image generator', () => {
  it.each(['school', 'university'])('does not advertise a retired image tool to %s students', (educationLevel) => {
    auth.user.educationLevel = educationLevel;
    const view = render(<DashboardSidebar />);
    expect(view.container.querySelector('a[href="/image-generator"]')).toBeNull();
    expect(view.container.querySelector('a[href="/scan"]')).not.toBeNull();
    expect(view.container.querySelector('a[href="/ai-tutor"]')).not.toBeNull();
  });

  it('removes Photo Engine and Photo Builder without removing the other tutor tools', () => {
    const view = render(<ConversationSidebar />);
    fireEvent.click(screen.getByRole('button', { name: 'More new options' }));
    expect(screen.queryByText('Photo Engine')).toBeNull();
    expect(screen.getByText('Presentation Builder')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Explore' }));
    expect(screen.queryByText('Photo Builder')).toBeNull();
    expect(screen.getByText('Test Generator')).toBeInTheDocument();
    expect(view.container.querySelector('a[href="/image-generator"]')).toBeNull();
  });
});
