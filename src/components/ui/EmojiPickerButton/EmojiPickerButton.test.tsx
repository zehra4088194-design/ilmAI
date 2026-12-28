import {afterEach,describe,it,expect,vi} from 'vitest';
import {cleanup,render,screen,fireEvent} from '@testing-library/react';
import {EmojiPickerButton} from './index';
afterEach(cleanup);
describe('Unicode emoji picker',()=>{
 it('searches by name and recalls selected emoji',()=>{
  const onSelect=vi.fn();render(<EmojiPickerButton onSelect={onSelect}/>);
  fireEvent.click(screen.getByRole('button',{name:'Add emoji'}));
  fireEvent.change(screen.getByRole('textbox',{name:'Search emojis'}),{target:{value:'thumbs up'}});
  fireEvent.click(screen.getByRole('button',{name:'thumbs up like yes'}));
  expect(onSelect).toHaveBeenCalledWith('👍');
  fireEvent.click(screen.getByRole('button',{name:'Recent'}));
  expect(screen.getByRole('button',{name:'thumbs up like yes'})).toBeInTheDocument();
 });
 it('filters category and handles a missing search result',()=>{
  render(<EmojiPickerButton onSelect={vi.fn()}/>);
  fireEvent.click(screen.getByRole('button',{name:'Add emoji'}));
  fireEvent.click(screen.getByRole('button',{name:'Study'}));
  expect(screen.getByRole('button',{name:'books study'})).toBeInTheDocument();
  expect(screen.queryByRole('button',{name:'red heart love'})).toBeNull();
  fireEvent.change(screen.getByRole('textbox',{name:'Search emojis'}),{target:{value:'nonexistent123'}});
  expect(screen.getByText('No matching emojis.')).toBeInTheDocument();
 });
});
