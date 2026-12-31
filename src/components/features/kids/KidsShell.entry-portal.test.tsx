import {afterEach,describe,expect,it,vi} from 'vitest';
import {cleanup,render,screen} from '@testing-library/react';
vi.mock('next/navigation',()=>({usePathname:()=>'/kids'}));
import {KidsShell} from './KidsShell';
afterEach(cleanup);
describe('eligible Kids student switch',()=>{
 it('keeps the existing learning rail and adds Entry Test for approved student in desktop and mobile',()=>{
   render(<KidsShell studentName="Fixture" xp={0} streak={0} entryPortalEnabled><div>Content</div></KidsShell>);
   const links=screen.getAllByRole('link',{name:'Entry Test'});expect(links).toHaveLength(2);
   links.forEach(link=>expect(link).toHaveAttribute('href','/entry-test'));
   expect(screen.getByText('Account')).toBeTruthy();
 });
 it('does not show for incomplete or ineligible profile',()=>{
   render(<KidsShell studentName="Fixture" xp={0} streak={0}><div>Content</div></KidsShell>);
   expect(screen.queryByRole('link',{name:'Entry Test'})).toBeNull();
 });
});
