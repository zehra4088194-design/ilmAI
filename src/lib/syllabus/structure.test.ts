import {describe,it,expect} from 'vitest';
import {suggestedNodeKinds,composeQuestionPrompt} from './structure';
describe('dynamic subject structure',()=>{
 it('offers mathematics exercise and nested part labels',()=>{expect(suggestedNodeKinds('Mathematics')).toContain('Exercise');expect(suggestedNodeKinds('Mathematics')).toContain('Subpart');});
 it('offers subject-specific language and Quran labels',()=>{expect(suggestedNodeKinds('Urdu')).toContain('غزل');expect(suggestedNodeKinds('English')).toContain('Grammar');expect(suggestedNodeKinds('Islamiat')).toContain('حدیث');expect(suggestedNodeKinds('Tarjuma Tul Quran')).toContain('آیت');});
 it('snapshots ancestor prompts and preserves multiline Unicode content',()=>{expect(composeQuestionPrompt(['Solve the following', '', 'For x = 2'], 'x² + 1')).toBe('Solve the following\n\nFor x = 2\n\nx² + 1');expect(composeQuestionPrompt(['ترجمہ کریں','ترجمہ کریں'],'آیت')).toBe('ترجمہ کریں\n\nآیت');});
});
