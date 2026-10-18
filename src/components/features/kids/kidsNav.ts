export const KIDS_NAV_GROUPS = [
  { key: 'today', label: 'Today' },
  { key: 'learn', label: 'Learn' },
  { key: 'play', label: 'Play' },
  { key: 'earn', label: 'Earn' },
] as const;

/**
 * The complete kids section list — one entry per /kids/* route. `accent` maps each section to
 * a kids.css card colour, `group` decides its sidebar bucket, and `keywords` is what the header
 * search matches on beyond the visible label (so "letters" finds English, "colors" finds
 * Adventure). Adding a route here is all a new kids section needs to appear in the sidebar.
 */
export const KIDS_NAV = [
  { key: 'home', href: '/kids', label: 'Home', emoji: '🏠', group: 'today', accent: 'purple', keywords: 'today adventure dashboard' },
  { key: 'mission', href: '/kids/mission', label: 'Mission', emoji: '🎯', group: 'today', accent: 'pink', keywords: 'daily steps check in' },
  { key: 'english', href: '/kids/english', label: 'English', emoji: '🔤', group: 'learn', accent: 'purple', keywords: 'letters alphabet spelling words' },
  { key: 'maths', href: '/kids/maths', label: 'Maths', emoji: '🔢', group: 'learn', accent: 'cyan', keywords: 'numbers counting add subtract big small' },
  { key: 'urdu', href: '/kids/urdu', label: 'Urdu', emoji: '🪄', group: 'learn', accent: 'green', keywords: 'huroof alfaz shapes rang' },
  { key: 'stories', href: '/kids/stories', label: 'Stories', emoji: '📖', group: 'learn', accent: 'pink', keywords: 'kahani read story book' },
  { key: 'gk', href: '/kids/gk', label: 'GK', emoji: '🌍', group: 'learn', accent: 'cyan', keywords: 'general knowledge facts world' },
  { key: 'islamic', href: '/kids/islamic', label: 'Islamic', emoji: '🕌', group: 'learn', accent: 'green', keywords: 'dua values prophet lessons' },
  { key: 'quran', href: '/kids/quran', label: 'Quran', emoji: '📗', group: 'learn', accent: 'green', keywords: 'class recitation practice teacher' },
  { key: 'memory', href: '/kids/memory', label: 'Memory', emoji: '🧠', group: 'play', accent: 'purple', keywords: 'pairs match game animals fruits' },
  { key: 'quiz', href: '/kids/quiz', label: 'Quiz', emoji: '❓', group: 'play', accent: 'cyan', keywords: 'questions test mcq' },
  { key: 'challenge', href: '/kids/challenge', label: 'Challenge', emoji: '⚡', group: 'play', accent: 'pink', keywords: 'daily one question star' },
  { key: 'listen-repeat', href: '/kids/listen-repeat', label: 'Listen', emoji: '🔊', group: 'play', accent: 'green', keywords: 'audio speak pronunciation words' },
  { key: 'rewards', href: '/kids/rewards', label: 'Rewards', emoji: '🏆', group: 'earn', accent: 'pink', keywords: 'stars badges achievements streak' },
] as const;

export type KidsNavItem = (typeof KIDS_NAV)[number];
export type KidsAccent = KidsNavItem['accent'];
