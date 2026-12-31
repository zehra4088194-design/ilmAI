import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {cleanup,render,screen,within,fireEvent} from '@testing-library/react';
const m=vi.hoisted(()=>({pathname:'/dashboard',query:'',profile:{role:'student',isProfileComplete:true,educationLevel:'school',gradeLevel:'GRADE_9',fullName:'Fixture Student',subscriptionTier:'FREE',xp:200} as Record<string,unknown>|null}));
vi.mock('next/navigation',()=>({usePathname:()=>m.pathname,useSearchParams:()=>new URLSearchParams(m.query)}));
vi.mock('@/hooks/auth/useAuth',()=>({useAuth:()=>({user:m.profile,signOut:vi.fn()})}));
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
 it('hides the switch when server membership eligibility denies a stale student profile',()=>{
   render(<DashboardSidebar entryPortalEnabled={false}/>);expect(screen.queryByRole('link',{name:'Entry Test'})).toBeNull();
 });
 it('does not display switch before profile completion',()=>{
   m.profile={...m.profile,isProfileComplete:false};render(<DashboardSidebar entryPortalEnabled/>);
   expect(screen.queryByRole('link',{name:'Entry Test'})).toBeNull();
 });
});
