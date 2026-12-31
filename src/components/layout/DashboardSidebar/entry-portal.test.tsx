import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {cleanup,render,screen,within,fireEvent} from '@testing-library/react';
const m=vi.hoisted(()=>({logout:vi.fn(),pathname:'/dashboard',query:'',profile:{role:'student',isProfileComplete:true,educationLevel:'school',gradeLevel:'GRADE_9',fullName:'Fixture Student',subscriptionTier:'FREE',xp:200} as Record<string,unknown>|null}));
vi.mock('next/navigation',()=>({usePathname:()=>m.pathname,useSearchParams:()=>new URLSearchParams(m.query)}));
vi.mock('@/hooks/auth/useAuth',()=>({useAuth:()=>({user:m.profile,signOut:m.logout})}));
vi.mock('@/components/features/support/SupportDonateWidget',()=>({SupportDonateWidget:()=>null}));
import {DashboardSidebar} from './index';
beforeEach(()=>{m.pathname='/dashboard';m.query='';m.profile={role:'student',isProfileComplete:true,educationLevel:'school',gradeLevel:'GRADE_9',fullName:'Fixture Student',subscriptionTier:'FREE',xp:200};});
afterEach(cleanup);
describe('student Entry Test portal switch',()=>{
 it.each(['school','college','university'])('shows Entry Test exactly under Account for complete %s student',level=>{
   m.profile={...m.profile,educationLevel:level};
   render(<DashboardSidebar entryPortalEnabled/>);
   const group=screen.getByText('Account').parentElement!;
   const link=within(group).getByRole('link',{name:'Entry Test'});
   expect(link).toHaveAttribute('href','/entry-test');
   expect(screen.getAllByRole('link',{name:'Entry Test'})).toHaveLength(1);
 });
 it('replaces the Account switch with Student and dedicated Entry navigation on the portal',()=>{
   m.pathname='/entry-test';m.query='tab=progress';
   render(<DashboardSidebar entryPortalEnabled/>);
   const group=screen.getByText('Account').parentElement!;
   expect(within(group).getByRole('link',{name:'Student'})).toHaveAttribute('href','/entry-test/student');
   expect(screen.getByRole('link',{name:'My Entry Progress'})).toHaveAttribute('aria-current','page');
   expect(screen.getByRole('link',{name:'Preparation'})).not.toHaveAttribute('aria-current');
   expect(screen.queryByRole('link',{name:'Diagnostic Test'})).toBeNull();
   expect(screen.queryByRole('link',{name:/^Progress$/})).toBeNull();
   expect(screen.queryByText(/200 XP/)).toBeNull();
 });
 it('shows the same switch in the mobile drawer and closes it on navigation',()=>{
   const setOpen=vi.fn();
   const {container}=render(<DashboardSidebar entryPortalEnabled mobileOpen onMobileOpenChange={setOpen}/>);
   const drawers=container.querySelectorAll('aside');expect(drawers.length).toBe(2);
   const link=within(drawers[1] as HTMLElement).getByRole('link',{name:'Entry Test'});
   link.addEventListener('click',event=>event.preventDefault());fireEvent.click(link);expect(setOpen).toHaveBeenCalledWith(false);
 });
 it.each(['teacher','parent','principal','admin'])('does not display switch for %s',role=>{
   m.profile={...m.profile,role};render(<DashboardSidebar entryPortalEnabled/>);
   expect(screen.queryByRole('link',{name:'Entry Test'})).toBeNull();
 });
 it('server-authenticated Grade9 keeps pinned Account, Entry Test and Logout when client user is null',()=>{
   m.profile=null; const summary={id:'owner',role:'student' as const,isProfileComplete:true,educationLevel:'school' as const,fullName:'Verified Student',subscriptionTier:'FREE' as const,xp:0,gradeLevel:'GRADE_9' as const};
   m.logout.mockResolvedValue(undefined);
   render(<DashboardSidebar entryPortalEnabled accountSummary={summary} authenticatedOwner="owner"/>);
   const account=screen.getByLabelText('Account navigation');
   const entry=within(account).getByRole('link',{name:'Entry Test'});
   expect(entry.closest('nav')).toBeNull();
   expect(screen.getByText('Verified Student')).toBeTruthy();
   fireEvent.click(screen.getByRole('button',{name:'Logout'}));expect(m.logout).toHaveBeenCalled();
 });
 it('server-authenticated staff cannot acquire Entry Test using a stale student client',()=>{
   const summary={id:'staff-owner',role:'teacher' as const,isProfileComplete:true,educationLevel:'school' as const,fullName:'Verified Teacher',subscriptionTier:'FREE' as const,xp:0};
   render(<DashboardSidebar accountSummary={summary} authenticatedOwner="staff-owner" entryPortalEnabled={false}/>);
   expect(screen.queryByRole('link',{name:'Entry Test'})).toBeNull();expect(screen.getByRole('button',{name:'Logout'})).toBeTruthy();
 });
 it('hides the switch when server membership eligibility denies a stale student profile',()=>{
   render(<DashboardSidebar entryPortalEnabled={false}/>);expect(screen.queryByRole('link',{name:'Entry Test'})).toBeNull();
 });
 it('does not display switch before profile completion',()=>{
   m.profile={...m.profile,isProfileComplete:false};render(<DashboardSidebar entryPortalEnabled/>);
   expect(screen.queryByRole('link',{name:'Entry Test'})).toBeNull();
 });
});
