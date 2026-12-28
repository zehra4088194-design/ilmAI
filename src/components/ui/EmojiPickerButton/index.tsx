'use client';

import { useMemo, useState } from 'react';
import { Smile } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils/cn';

// A curated, WhatsApp-style emoji set grouped by category — plain Unicode characters rendered by
// the OS/browser's own emoji font, so no image assets or npm emoji-data package are needed. Kept
// to the ones students/parents/teachers actually reach for in a study-app chat rather than the
// full ~3800-emoji Unicode set, which would make the picker unwieldy on a small chat input.
type EmojiEntry = { emoji:string; name:string };
const group = (label:string, entries:readonly (readonly [string,string])[]) => ({label,emojis:entries.map(([emoji,name])=>({emoji,name}))});
const EMOJI_GROUPS = [
  group("Smileys", [["😀","grin smile happy"],["😁","grinning happy"],["😂","laugh tears joy"],["🤣","rolling laughing"],["😊","smile blush"],["😍","heart eyes love"],["😘","kiss"],["😉","wink"],["😎","sunglasses cool"],["🤩","star struck"],["🥳","party celebrate"],["😇","angel halo"],["🙂","smile"],["🙃","upside down"],["😅","sweat laughing"],["🤗","hug"],["😆","laugh"],["😋","yummy"],["🤭","giggle"],["😌","relieved"]]),
  group("Feelings", [["😢","cry sad"],["😭","sob crying"],["😡","angry"],["😱","scream shock"],["😴","sleep tired"],["🥺","pleading"],["😬","grimace"],["🤔","thinking"],["😐","neutral"],["🙄","eye roll"],["😳","embarrassed"],["🤯","mind blown"],["😤","frustrated"],["🥲","sad smile"],["😔","sad pensive"],["😮","surprised"],["😨","fear"],["😕","confused"],["😞","disappointed"],["😟","worried"]]),
  group("Gestures", [["👍","thumbs up like yes"],["👎","thumbs down no"],["👏","clap applause"],["🙏","pray thanks"],["🤝","handshake"],["✌️","peace victory"],["🤞","crossed fingers"],["👌","okay"],["💪","strong muscle"],["🙌","raised hands"],["👋","wave hi hello bye"],["🤙","call me"],["✋","hand stop"],["🫡","salute"],["🫶","heart hands"],["🤟","love you"],["🤲","palms up"],["👉","point right"],["👈","point left"],["☝️","point up"]]),
  group("Study", [["📚","books study"],["📖","read book"],["✏️","pencil write"],["📝","notes"],["🎯","target"],["💡","idea"],["🧠","brain"],["⏰","alarm time"],["✅","check correct yes"],["❌","cross wrong no"],["🔥","fire"],["⭐","star"],["🏆","trophy"],["📊","chart graph"],["🎓","graduation"],["💯","hundred perfect"],["🧮","abacus math"],["📐","ruler geometry"],["🖊️","pen"],["💻","computer laptop"],["🔬","microscope"],["🔭","telescope"],["📄","document pdf"],["📌","pin"],["📅","calendar"]]),
  group("Hearts", [["❤️","red heart love"],["🧡","orange heart"],["💛","yellow heart"],["💚","green heart"],["💙","blue heart"],["💜","purple heart"],["🖤","black heart"],["🤍","white heart"],["💕","two hearts"],["✨","sparkles"],["🎉","celebration party"],["🎊","confetti"],["👀","look eyes"],["❗","exclamation"],["💖","sparkling heart"],["💝","gift heart"],["💗","growing heart"],["💔","broken heart"],["🌹","rose"],["🌟","glowing star"]]),
  group("Everyday", [["🌞","sun"],["🌙","moon"],["🌧️","rain"],["🌈","rainbow"],["☕","coffee tea"],["🍕","pizza"],["🍎","apple"],["⚽","football"],["🏠","home"],["🚗","car"],["🎵","music"],["🎁","gift"],["🎈","balloon"],["📷","camera"],["📱","phone"],["🔔","bell"],["💬","speech bubble"],["🤍","white heart"]]),
];

const ALL_EMOJIS = Array.from(new Map(EMOJI_GROUPS.flatMap(group => group.emojis).map(entry => [entry.emoji,entry])).values());

/**
 * WhatsApp-style emoji picker for chat inputs — a Smile icon that opens a grid of tappable
 * emojis; picking one calls `onSelect` with the character so the caller can insert it into
 * whatever text state backs its own input. Shared across every 1:1/group chat surface (Study
 * Buddies, parent<->student, parent<->teacher, parent<->principal) instead of each hand-rolling
 * its own.
 */
export function EmojiPickerButton({ onSelect, disabled }: { onSelect: (emoji: string) => void; disabled?: boolean }) {
  const [open, setOpen] = useState(false);
  const [query,setQuery] = useState('');
  const [category,setCategory] = useState('All');
  const [recent,setRecent] = useState<EmojiEntry[]>([]);
  const entries = useMemo(() => {
    const source = category==='Recent'?recent:category==='All'?ALL_EMOJIS:EMOJI_GROUPS.find(g=>g.label===category)?.emojis||[];
    const q=query.trim().toLowerCase();
    return q ? ALL_EMOJIS.filter(e=>e.name.includes(q)||e.emoji===q) : source;
  },[query,category,recent]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          disabled={disabled}
          aria-label="Add emoji"
          title="Add emoji"
        >
          <Smile className="h-4 w-4" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72 max-w-[85vw] bg-background p-2">
        <Input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search emojis…" aria-label="Search emojis" className="h-8 text-sm mb-2"/>
        <div className="flex flex-wrap gap-1 mb-2" aria-label="Emoji categories">
          {['Recent','All',...EMOJI_GROUPS.map(g=>g.label)].map(label=><button key={label} type="button" onClick={()=>{setCategory(label);setQuery('');}} aria-pressed={category===label&&!query} className={cn('rounded px-2 py-1 text-[10px]','hover:bg-muted',category===label&&!query?'bg-muted font-semibold':'')}>{label}</button>)}
        </div>
        <div className="max-h-64 overflow-y-auto pr-1">
          {!entries.length&&<p className="text-muted-foreground text-xs py-3">{query?'No matching emojis.':'No recent emojis yet.'}</p>}
          <div className="grid grid-cols-8 gap-0.5">
            {entries.map(entry=>(
              <button key={entry.emoji} type="button" aria-label={entry.name} title={entry.name}
                onClick={()=>{onSelect(entry.emoji);setRecent(old=>[entry,...old.filter(e=>e.emoji!==entry.emoji)].slice(0,24));}}
                className="flex h-8 w-8 items-center justify-center rounded-md text-lg leading-none transition-colors hover:bg-muted">
                {entry.emoji}
              </button>
            ))}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
