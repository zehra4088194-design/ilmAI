// @vitest-environment jsdom
import {afterEach,describe,expect,it,vi} from 'vitest';
import {render,screen,waitFor,cleanup,fireEvent,act} from '@testing-library/react';
import {CreditBalancePill} from './index';
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
describe('visible AI usage indicator',()=>{
 it('shows remaining arc, not a prominent credit count; details stay accessible/tappable',async()=>{
 vi.stubGlobal('fetch',vi.fn(async()=>({ok:true,json:async()=>({data:{remaining:8000,usageGauge:{basis:'plan',total:8000,remaining:7800,capacity:12000,walletAvailable:200,frozen:false,periodEnd:null}}})})));
 render(<CreditBalancePill showRemaining/>);
 const ring=await screen.findByTestId('usage-gauge-progress');expect(ring.getAttribute('stroke-dashoffset')).toBe('35');
 const button=screen.getByRole('button');expect(button.getAttribute('aria-label')).toContain('8,000 AI credits available');expect(button.textContent).not.toContain('8,000');expect(button.textContent).toContain('AI usage remaining');fireEvent.click(button);expect(await screen.findByText(/Current plan: 7,800 of 12,000/)).toBeTruthy();expect(screen.getByRole('link',{name:'Manage plan'}).getAttribute('href')).toBe('/subscription#credits');
 });
 it('completed credit action refreshes 12000 to 11995 immediately without a timer',async()=>{
 let available=12000;
 vi.stubGlobal('fetch',vi.fn(async()=>({ok:true,json:async()=>({data:{remaining:available,usageGauge:{basis:'plan',total:available,remaining:available,capacity:12000,walletAvailable:0,frozen:false,periodEnd:null}}})})));
 render(<CreditBalancePill/>);
 await waitFor(()=>expect(screen.getByTestId('usage-gauge-progress').getAttribute('stroke-dashoffset')).toBe('0'));
 available=11995;window.dispatchEvent(new Event('ilm-ai-credits-changed'));
 await waitFor(()=>expect(Number(screen.getByTestId('usage-gauge-progress').getAttribute('stroke-dashoffset'))).toBeCloseTo(100*(1-11995/12000),6));
 expect(screen.getByRole('button').getAttribute('aria-label')).toContain('11,995 AI credits available');
 });
 it('a late older request cannot overwrite a newer credit-completion response',async()=>{
 let completeOld:(value:any)=>void=()=>{};
 const response=(amount:number)=>({ok:true,json:async()=>({data:{remaining:amount,usageGauge:{basis:'plan',total:amount,remaining:amount,capacity:12000,walletAvailable:0,frozen:false,periodEnd:null}}})});
 const fetch=vi.fn().mockImplementationOnce(()=>new Promise(resolve=>{completeOld=resolve;})).mockResolvedValue(response(11995));vi.stubGlobal('fetch',fetch);
 render(<CreditBalancePill/>);await waitFor(()=>expect(fetch).toHaveBeenCalledTimes(1));
 window.dispatchEvent(new Event('ilm-ai-credits-changed'));
 await waitFor(()=>expect(screen.getByRole('button').getAttribute('aria-label')).toContain('11,995'));
 await act(async()=>completeOld(response(12000)));
 expect(screen.getByRole('button').getAttribute('aria-label')).toContain('11,995');
 });
 it('failed refresh marks last verified balance and withdraws the exact current arc',async()=>{
 let fail=false;
 vi.stubGlobal('fetch',vi.fn(async()=>fail?{ok:false}:{ok:true,json:async()=>({data:{remaining:12000,usageGauge:{basis:'plan',total:12000,remaining:12000,capacity:12000,walletAvailable:0,frozen:false,periodEnd:null}}})}));
 render(<CreditBalancePill/>);await screen.findByTestId('usage-gauge-progress');
 fail=true;window.dispatchEvent(new Event('ilm-ai-credits-changed'));
 await waitFor(()=>expect(screen.getByRole('button').getAttribute('aria-label')).toContain('Last verified balance; refresh unavailable'));
 expect(screen.queryByTestId('usage-gauge-progress')).toBeNull();
 expect(screen.getByRole('button').getAttribute('aria-label')).toContain('12,000 AI credits available');
 });
 it('wallet-only balance retains exact accessible count but no fabricated progress',async()=>{
 vi.stubGlobal('fetch',vi.fn(async()=>({ok:true,json:async()=>({data:{remaining:50,usageGauge:{basis:'unknown',total:50,remaining:null,capacity:null,walletAvailable:50,frozen:false,periodEnd:null}}})})));
 render(<CreditBalancePill/>);
 await waitFor(()=>expect(screen.getByRole('button').getAttribute('aria-label')).toContain('50 AI credits available'));
 expect(screen.queryByTestId('usage-gauge-progress')).toBeNull();expect(screen.getByRole('button').textContent).not.toContain('50');
 });
});
