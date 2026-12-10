// Completed decisions in the scripted hand, in the order the snapshots resolve them.
const SIM_DECISIONS = [
  ['FOLD', 'З десяткою та п’ятіркою різної масті скидаю.'],
  ['CALL 20', 'Дев’ять-вісім однієї масті можуть добре зачепитися за флоп.'],
  ['RAISE TO 60', 'З королем і дамою підвищую до 60.'],
  ['RAISE TO 180', 'З парою тузів хочу збільшити банк.'],
  ['CALL 120', 'Доплачую 120, щоб побачити флоп.'],
  ['CHECK', 'Чекаю з двома оверкартами до флопу.'],
  ['BET 150', 'Мої тузи старші за будь-яку пару на дошці.'],
  ['CALL 150', 'Король або дама ще можуть посилити мою руку.'],
  ['CHECK', 'Перевірю, чи суперник поставить знову.'],
  ['CHECK', 'Залишу банк без підвищення на терні.'],
  ['BET 300', 'Після двох чеків на терні ставлю з королем. Менша пара ще може заплатити.', {
    id: 'demo-turn-check', player: 'DeepSeek Flash',
    text: 'У цій роздачі підвищив до 180 на префлопі, поставив 150 на флопі й зіграв чек на терні.'
  }],
  ['CALL 300', 'Колую. Якщо Gemini добирає з парою королів, мої тузи попереду.'],
];

// Full simulation states with 5 players
const SIM_GAME_STEPS = [
  {
    stage: "Pre-flop",
    total_pot: 30,
    current_blinds: "10/20",
    blinds_timer: 5,
    active_player_index: 2, // GPT-4o Mini turn
    players: [
      { name: "DeepSeek Flash", stack: 1480, current_bet: 20, cards: [{ Suit: "♠", Rank: 14 }, { Suit: "♥", Rank: 14 }], is_active: false, time_left: 8 },
      { name: "Gemini Lite", stack: 1500, current_bet: 0, cards: [{ Suit: "♦", Rank: 13 }, { Suit: "♣", Rank: 12 }], is_active: false, time_left: 8 },
      { name: "GPT-4o Mini", stack: 1490, current_bet: 10, cards: [{ Suit: "♣", Rank: 5 }, { Suit: "♦", Rank: 10 }], is_active: true, time_left: 8 },
      { name: "Qwen 2.5 72B", stack: 1500, current_bet: 0, cards: [{ Suit: "♥", Rank: 9 }, { Suit: "♥", Rank: 8 }], is_active: false, time_left: 8 },
      { name: "Llama 3 8B", stack: 1500, current_bet: 0, cards: [{ Suit: "♠", Rank: 2 }, { Suit: "♦", Rank: 7 }], is_active: false, time_left: 8 }
    ],
    board: [],
    result: ""
  },
  {
    stage: "Pre-flop",
    total_pot: 30,
    current_blinds: "10/20",
    blinds_timer: 5,
    active_player_index: 3, // Qwen 2.5 72B turn
    players: [
      { name: "DeepSeek Flash", stack: 1480, current_bet: 20, cards: [{ Suit: "♠", Rank: 14 }, { Suit: "♥", Rank: 14 }], is_active: false, time_left: 8 },
      { name: "Gemini Lite", stack: 1500, current_bet: 0, cards: [{ Suit: "♦", Rank: 13 }, { Suit: "♣", Rank: 12 }], is_active: false, time_left: 8 },
      { name: "GPT-4o Mini", stack: 1490, current_bet: 0, cards: [], is_active: false, time_left: 0, status: "Fold" },
      { name: "Qwen 2.5 72B", stack: 1500, current_bet: 0, cards: [{ Suit: "♥", Rank: 9 }, { Suit: "♥", Rank: 8 }], is_active: true, time_left: 8 },
      { name: "Llama 3 8B", stack: 1500, current_bet: 0, cards: [{ Suit: "♠", Rank: 2 }, { Suit: "♦", Rank: 7 }], is_active: false, time_left: 8 }
    ],
    board: [],
    result: ""
  },
  {
    stage: "Pre-flop",
    total_pot: 50,
    current_blinds: "10/20",
    blinds_timer: 5,
    active_player_index: 1, // Gemini Lite turn
    players: [
      { name: "DeepSeek Flash", stack: 1480, current_bet: 20, cards: [{ Suit: "♠", Rank: 14 }, { Suit: "♥", Rank: 14 }], is_active: false, time_left: 8 },
      { name: "Gemini Lite", stack: 1500, current_bet: 0, cards: [{ Suit: "♦", Rank: 13 }, { Suit: "♣", Rank: 12 }], is_active: true, time_left: 8 },
      { name: "GPT-4o Mini", stack: 1490, current_bet: 0, cards: [], is_active: false, time_left: 0, status: "Fold" },
      { name: "Qwen 2.5 72B", stack: 1480, current_bet: 20, cards: [{ Suit: "♥", Rank: 9 }, { Suit: "♥", Rank: 8 }], is_active: false, time_left: 8, status: "Call" },
      { name: "Llama 3 8B", stack: 1500, current_bet: 0, cards: [], is_active: false, time_left: 0, status: "Fold" }
    ],
    board: [],
    result: ""
  },
  {
    stage: "Pre-flop",
    total_pot: 110,
    current_blinds: "10/20",
    blinds_timer: 5,
    active_player_index: 0, // DeepSeek Flash turn
    players: [
      { name: "DeepSeek Flash", stack: 1480, current_bet: 20, cards: [{ Suit: "♠", Rank: 14 }, { Suit: "♥", Rank: 14 }], is_active: true, time_left: 8 },
      { name: "Gemini Lite", stack: 1440, current_bet: 60, cards: [{ Suit: "♦", Rank: 13 }, { Suit: "♣", Rank: 12 }], is_active: false, time_left: 8, status: "Raise 60" },
      { name: "GPT-4o Mini", stack: 1490, current_bet: 0, cards: [], is_active: false, time_left: 0, status: "Fold" },
      { name: "Qwen 2.5 72B", stack: 1480, current_bet: 20, cards: [{ Suit: "♥", Rank: 9 }, { Suit: "♥", Rank: 8 }], is_active: false, time_left: 8 },
      { name: "Llama 3 8B", stack: 1500, current_bet: 0, cards: [], is_active: false, time_left: 0, status: "Fold" }
    ],
    board: [],
    result: ""
  },
  {
    stage: "Pre-flop",
    total_pot: 270,
    current_blinds: "10/20",
    blinds_timer: 5,
    active_player_index: 1, // Gemini Lite turn
    players: [
      { name: "DeepSeek Flash", stack: 1320, current_bet: 180, cards: [{ Suit: "♠", Rank: 14 }, { Suit: "♥", Rank: 14 }], is_active: false, time_left: 8, status: "Raise 180" },
      { name: "Gemini Lite", stack: 1440, current_bet: 60, cards: [{ Suit: "♦", Rank: 13 }, { Suit: "♣", Rank: 12 }], is_active: true, time_left: 8 },
      { name: "GPT-4o Mini", stack: 1490, current_bet: 0, cards: [], is_active: false, time_left: 0, status: "Fold" },
      { name: "Qwen 2.5 72B", stack: 1480, current_bet: 20, cards: [{ Suit: "♥", Rank: 9 }, { Suit: "♥", Rank: 8 }], is_active: false, time_left: 8, status: "Fold" },
      { name: "Llama 3 8B", stack: 1500, current_bet: 0, cards: [], is_active: false, time_left: 0, status: "Fold" }
    ],
    board: [],
    result: ""
  },
  {
    stage: "Flop",
    total_pot: 390,
    current_blinds: "10/20",
    blinds_timer: 5,
    active_player_index: 1, // Gemini Lite checks
    players: [
      { name: "DeepSeek Flash", stack: 1320, current_bet: 0, cards: [{ Suit: "♠", Rank: 14 }, { Suit: "♥", Rank: 14 }], is_active: false, time_left: 8 },
      { name: "Gemini Lite", stack: 1320, current_bet: 0, cards: [{ Suit: "♦", Rank: 13 }, { Suit: "♣", Rank: 12 }], is_active: true, time_left: 8 },
      { name: "GPT-4o Mini", stack: 1490, current_bet: 0, cards: [], is_active: false, time_left: 0, status: "Fold" },
      { name: "Qwen 2.5 72B", stack: 1480, current_bet: 0, cards: [], is_active: false, time_left: 0, status: "Fold" },
      { name: "Llama 3 8B", stack: 1500, current_bet: 0, cards: [], is_active: false, time_left: 0, status: "Fold" }
    ],
    board: [{ Suit: "♣", Rank: 11 }, { Suit: "♦", Rank: 5 }, { Suit: "♥", Rank: 2 }],
    result: ""
  },
  {
    stage: "Flop",
    total_pot: 390,
    current_blinds: "10/20",
    blinds_timer: 5,
    active_player_index: 0, // DeepSeek Flash bets 150
    players: [
      { name: "DeepSeek Flash", stack: 1320, current_bet: 0, cards: [{ Suit: "♠", Rank: 14 }, { Suit: "♥", Rank: 14 }], is_active: true, time_left: 8 },
      { name: "Gemini Lite", stack: 1320, current_bet: 0, cards: [{ Suit: "♦", Rank: 13 }, { Suit: "♣", Rank: 12 }], is_active: false, time_left: 8, status: "Check" },
      { name: "GPT-4o Mini", stack: 1490, current_bet: 0, cards: [], is_active: false, time_left: 0, status: "Fold" },
      { name: "Qwen 2.5 72B", stack: 1480, current_bet: 0, cards: [], is_active: false, time_left: 0, status: "Fold" },
      { name: "Llama 3 8B", stack: 1500, current_bet: 0, cards: [], is_active: false, time_left: 0, status: "Fold" }
    ],
    board: [{ Suit: "♣", Rank: 11 }, { Suit: "♦", Rank: 5 }, { Suit: "♥", Rank: 2 }],
    result: ""
  },
  {
    stage: "Flop",
    total_pot: 540,
    current_blinds: "10/20",
    blinds_timer: 5,
    active_player_index: 1, // Gemini Lite calls
    players: [
      { name: "DeepSeek Flash", stack: 1170, current_bet: 150, cards: [{ Suit: "♠", Rank: 14 }, { Suit: "♥", Rank: 14 }], is_active: false, time_left: 8, status: "Bet 150" },
      { name: "Gemini Lite", stack: 1320, current_bet: 0, cards: [{ Suit: "♦", Rank: 13 }, { Suit: "♣", Rank: 12 }], is_active: true, time_left: 8 },
      { name: "GPT-4o Mini", stack: 1490, current_bet: 0, cards: [], is_active: false, time_left: 0, status: "Fold" },
      { name: "Qwen 2.5 72B", stack: 1480, current_bet: 0, cards: [], is_active: false, time_left: 0, status: "Fold" },
      { name: "Llama 3 8B", stack: 1500, current_bet: 0, cards: [], is_active: false, time_left: 0, status: "Fold" }
    ],
    board: [{ Suit: "♣", Rank: 11 }, { Suit: "♦", Rank: 5 }, { Suit: "♥", Rank: 2 }],
    result: ""
  },
  {
    stage: "Turn",
    total_pot: 690,
    current_blinds: "10/20",
    blinds_timer: 5,
    active_player_index: 1, // Gemini Lite checks
    players: [
      { name: "DeepSeek Flash", stack: 1170, current_bet: 0, cards: [{ Suit: "♠", Rank: 14 }, { Suit: "♥", Rank: 14 }], is_active: false, time_left: 8 },
      { name: "Gemini Lite", stack: 1170, current_bet: 0, cards: [{ Suit: "♦", Rank: 13 }, { Suit: "♣", Rank: 12 }], is_active: true, time_left: 8 },
      { name: "GPT-4o Mini", stack: 1490, current_bet: 0, cards: [], is_active: false, time_left: 0, status: "Fold" },
      { name: "Qwen 2.5 72B", stack: 1480, current_bet: 0, cards: [], is_active: false, time_left: 0, status: "Fold" },
      { name: "Llama 3 8B", stack: 1500, current_bet: 0, cards: [], is_active: false, time_left: 0, status: "Fold" }
    ],
    board: [{ Suit: "♣", Rank: 11 }, { Suit: "♦", Rank: 5 }, { Suit: "♥", Rank: 2 }, { Suit: "♦", Rank: 13 }],
    result: ""
  },
  {
    stage: "Turn",
    total_pot: 690,
    current_blinds: "10/20",
    blinds_timer: 5,
    active_player_index: 0, // DeepSeek Flash checks
    players: [
      { name: "DeepSeek Flash", stack: 1170, current_bet: 0, cards: [{ Suit: "♠", Rank: 14 }, { Suit: "♥", Rank: 14 }], is_active: true, time_left: 8 },
      { name: "Gemini Lite", stack: 1170, current_bet: 0, cards: [{ Suit: "♦", Rank: 13 }, { Suit: "♣", Rank: 12 }], is_active: false, time_left: 8, status: "Check" },
      { name: "GPT-4o Mini", stack: 1490, current_bet: 0, cards: [], is_active: false, time_left: 0, status: "Fold" },
      { name: "Qwen 2.5 72B", stack: 1480, current_bet: 0, cards: [], is_active: false, time_left: 0, status: "Fold" },
      { name: "Llama 3 8B", stack: 1500, current_bet: 0, cards: [], is_active: false, time_left: 0, status: "Fold" }
    ],
    board: [{ Suit: "♣", Rank: 11 }, { Suit: "♦", Rank: 5 }, { Suit: "♥", Rank: 2 }, { Suit: "♦", Rank: 13 }],
    result: ""
  },
  {
    stage: "River",
    total_pot: 690,
    current_blinds: "10/20",
    blinds_timer: 5,
    active_player_index: 1, // Gemini Lite bets 300
    players: [
      { name: "DeepSeek Flash", stack: 1170, current_bet: 0, cards: [{ Suit: "♠", Rank: 14 }, { Suit: "♥", Rank: 14 }], is_active: false, time_left: 8, status: "Check" },
      { name: "Gemini Lite", stack: 1170, current_bet: 0, cards: [{ Suit: "♦", Rank: 13 }, { Suit: "♣", Rank: 12 }], is_active: true, time_left: 8 },
      { name: "GPT-4o Mini", stack: 1490, current_bet: 0, cards: [], is_active: false, time_left: 0, status: "Fold" },
      { name: "Qwen 2.5 72B", stack: 1480, current_bet: 0, cards: [], is_active: false, time_left: 0, status: "Fold" },
      { name: "Llama 3 8B", stack: 1500, current_bet: 0, cards: [], is_active: false, time_left: 0, status: "Fold" }
    ],
    board: [{ Suit: "♣", Rank: 11 }, { Suit: "♦", Rank: 5 }, { Suit: "♥", Rank: 2 }, { Suit: "♦", Rank: 13 }, { Suit: "♠", Rank: 9 }],
    result: ""
  },
  {
    stage: "River",
    total_pot: 990,
    current_blinds: "10/20",
    blinds_timer: 5,
    active_player_index: 0, // DeepSeek Flash calls
    players: [
      { name: "DeepSeek Flash", stack: 1170, current_bet: 0, cards: [{ Suit: "♠", Rank: 14 }, { Suit: "♥", Rank: 14 }], is_active: true, time_left: 8 },
      { name: "Gemini Lite", stack: 870, current_bet: 300, cards: [{ Suit: "♦", Rank: 13 }, { Suit: "♣", Rank: 12 }], is_active: false, time_left: 8, status: "Bet 300" },
      { name: "GPT-4o Mini", stack: 1490, current_bet: 0, cards: [], is_active: false, time_left: 0, status: "Fold" },
      { name: "Qwen 2.5 72B", stack: 1480, current_bet: 0, cards: [], is_active: false, time_left: 0, status: "Fold" },
      { name: "Llama 3 8B", stack: 1500, current_bet: 0, cards: [], is_active: false, time_left: 0, status: "Fold" }
    ],
    board: [{ Suit: "♣", Rank: 11 }, { Suit: "♦", Rank: 5 }, { Suit: "♥", Rank: 2 }, { Suit: "♦", Rank: 13 }, { Suit: "♠", Rank: 9 }],
    result: ""
  },
  {
    stage: "Showdown",
    total_pot: 1290,
    current_blinds: "10/20",
    blinds_timer: 4,
    active_player_index: -1,
    players: [
      { name: "DeepSeek Flash", stack: 2160, current_bet: 0, cards: [{ Suit: "♠", Rank: 14 }, { Suit: "♥", Rank: 14 }], is_active: false, time_left: 0, status: "Winner!" },
      { name: "Gemini Lite", stack: 870, current_bet: 0, cards: [{ Suit: "♦", Rank: 13 }, { Suit: "♣", Rank: 12 }], is_active: false, time_left: 0, status: "Revealed" },
      { name: "GPT-4o Mini", stack: 1490, current_bet: 0, cards: [], is_active: false, time_left: 0, status: "Fold" },
      { name: "Qwen 2.5 72B", stack: 1480, current_bet: 0, cards: [], is_active: false, time_left: 0, status: "Fold" },
      { name: "Llama 3 8B", stack: 1500, current_bet: 0, cards: [], is_active: false, time_left: 0, status: "Fold" }
    ],
    board: [{ Suit: "♣", Rank: 11 }, { Suit: "♦", Rank: 5 }, { Suit: "♥", Rank: 2 }, { Suit: "♦", Rank: 13 }, { Suit: "♠", Rank: 9 }],
    result: "🏆 DeepSeek Flash виграє 1 290 фішок із парою тузів."
  }
];

export { SIM_DECISIONS, SIM_GAME_STEPS };
