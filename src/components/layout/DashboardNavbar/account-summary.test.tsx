import {afterEach,describe,expect,it,vi} from 'vitest';
import {cleanup,render,screen} from '@testing-library/react';
vi.mock('next/navigation',()=>({usePathname:()=>'/study'}));
vi.mock('@/hooks/auth/useAuth',()=>({useAuth:()=>({user:null})}));
vi.mock('@/components/features/ai-selector/CreditBalancePill',()=>({CreditBalancePill:()=>null}));
vi.mock('@/components/ui/LanguageSwitcher',()=>({LanguageSwitcher:()=>null}));
vi.mock('@/components/common/ThemeToggle',()=>({ThemeToggle:()=>null}));
vi.mock('@/components/ui/NotificationBell',()=>({NotificationBell:()=>null}));
import {DashboardNavbar} from './index';
afterEach(()=>{cleanup();vi.unstubAllGlobals()});
describe('server verified account controls',()=>{
 it('shows verified actual XP and subscription when client profile has not hydrated',()=>{
  vi.stubGlobal('fetch',vi.fn(async()=>({ok:false,json:async()=>({})})));
  render(<DashboardNavbar authenticatedOwner="owner" accountSummary={{id:'owner',role:'student',isProfileComplete:true,educationLevel:'school',fullName:'Fixture',subscriptionTier:'FREE',xp:123}}/>);
  expect(screen.getByText('123 XP')).toBeTruthy();expect(screen.getByText('Upgrade Pro')).toBeTruthy();
 });
 it('does not invent XP or subscription if the profile read failed',()=>{
  vi.stubGlobal('fetch',vi.fn(async()=>({ok:false,json:async()=>({})})));
  render(<DashboardNavbar authenticatedOwner="owner" accountSummary={{id:'owner',role:'student',isProfileComplete:true,educationLevel:'school',fullName:'Fixture'}}/>);
  expect(screen.queryByText(/ XP$/)).toBeNull();expect(screen.queryByText('Upgrade Pro')).toBeNull();
 });
});
