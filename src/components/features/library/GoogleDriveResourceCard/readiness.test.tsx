import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
const auth=vi.hoisted(()=>({tier:'FREE'}));
vi.mock('next-themes',()=>({useTheme:()=>({theme:'light'})}));
vi.mock('@/hooks/auth/useAuth',()=>({useAuth:()=>({user:{id:'learner',subscriptionTier:auth.tier}})}));
vi.mock('@/hooks/usePlatformSettings',()=>({usePlatformSettings:()=>({
  pdfThemeMode:'light', subscriptionPlans:{FREE:{access:{downloadPDF:false}},PRO:{access:{downloadPDF:true}},ELITE:{access:{downloadPDF:true}}},
})}));
vi.mock('@/hooks/offline/useOfflineSaved',()=>({useOfflineSaved:()=>({saved:false,markSaved:()=>{}})}));
vi.mock('@/lib/offline/resources',()=>({saveProtectedResourceOffline:vi.fn()}));
vi.mock('@/components/features/resources/ProtectedResourceReader',()=>({ProtectedResourceReader:()=>null}));
vi.mock('@/components/features/ai/AiAnswerRenderer',()=>({AiAnswerRenderer:()=>null}));
import { GoogleDriveResourceCard } from './index';
const resource={id:'current-unit2',title:'Current system design question bank',resourceType:'notes' as const,hasContextText:false,savedQuestionsReady:true};

afterEach(()=>{cleanup();auth.tier='FREE';});
describe('file ready badges and independent quiz plan access',()=>{
 it('shows saved question readiness without companion text, preserving Free quiz gating',()=>{
   render(<GoogleDriveResourceCard resource={resource}/>);
   expect(screen.getByText('Saved questions ready')).toBeInTheDocument();
   expect(screen.queryByText('Companion text available')).toBeNull();
   expect(screen.getByRole('button',{name:'Read PDF'})).toBeEnabled();
   expect(screen.getByRole('link',{name:/Test from this file Pro/})).toHaveAttribute('href','/subscription');
 });
 it('does not require companion text to offer the existing paid file test',()=>{
   auth.tier='PRO';
   render(<GoogleDriveResourceCard resource={resource}/>);
   expect(screen.getByText('Saved questions ready')).toBeInTheDocument();
   expect(screen.queryByText('Companion text available')).toBeNull();
   expect(screen.getByRole('link',{name:'Test from this file'})).toHaveAttribute('href','/resource-test-builder/library/current-unit2');
 });
 it('labels companion-only files accurately and never presents a saved-question badge without confirmed readiness',()=>{
   render(<GoogleDriveResourceCard resource={{...resource,hasContextText:true,savedQuestionsReady:undefined}}/>);
   expect(screen.getByText('Companion text available')).toBeInTheDocument();
   expect(screen.queryByText('Saved questions ready')).toBeNull();
 });
});
