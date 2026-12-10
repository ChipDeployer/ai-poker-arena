export const RANK_MAP = { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' };

export const SUIT_MAP = {
  '♠': { isRed: false }, '♣': { isRed: false },
  '♥': { isRed: true }, '♦': { isRed: true }
};

export const THEME_CONFIGS = {
  classic: { name: 'Royal Emerald', bodyClass: 'theme-classic' },
  cyber: { name: 'Cyber Neon', bodyClass: 'theme-cyber' },
  vice: { name: 'Vice City', bodyClass: 'theme-vice' }
};

export const STAGE_NAMES = {
  Offline: 'Очікування', Waiting: 'Очікування', Idle: 'Очікування',
  'Pre-flop': 'Префлоп', Flop: 'Флоп', Turn: 'Терн', River: 'Рівер',
  Showdown: 'Шоудаун', 'Tournament Over': 'Турнір завершено'
};
