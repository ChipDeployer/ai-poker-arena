import { LocaleContext, translator } from './lib/locale';
import { useCallback, useEffect, useRef, useState } from 'react';
import { RANK_MAP, THEME_CONFIGS } from './lib/constants';
import { useSoundEngine } from './hooks/useSoundEngine';
import { useWebSocket } from './hooks/useWebSocket';
import { useSimulation } from './hooks/useSimulation';
import { SIM_GAME_STEPS } from './lib/simulation-data';
import Broadcast from './components/broadcast/Broadcast';
import Header from './components/header/Header';
import StatusBoard from './components/dashboard/StatusBoard';
import PokerTable from './components/table/PokerTable';
import Sidebar from './components/sidebar/Sidebar';
import AdminPanel from './components/admin/AdminPanel';

const INITIAL_GAME_STATE = {
  stage: 'Offline', total_pot: 0, current_blinds: '50/100', blinds_timer: 8,
  active_player_index: -1, board: [], result: '',
  players: ['DeepSeek V3', 'Gemini Lite', 'GPT-4o Mini', 'Qwen 2.5 72B', 'Llama 3.1 8B']
    .map(name => ({ name, stack: 5000, current_bet: 0, cards: [] }))
};

const initialParams = new URLSearchParams(location.search);
const initialDemo = initialParams.get('demo') === '1';
const initialState = initialDemo ? { ...SIM_GAME_STEPS[0], hands_played: 1 } : INITIAL_GAME_STATE;

function setParam(key, value) {
  const url = new URL(location.href);
  if (value) url.searchParams.set(key, value);
  else url.searchParams.delete(key);
  window.history.replaceState(window.history.state, '', url);
}

export default function App() {
  const [language, setLanguage] = useState(() => localStorage.getItem('poker_language') === 'en' ? 'en' : 'uk');
  useEffect(() => {
    document.documentElement.lang = language;
    localStorage.setItem('poker_language', language);
  }, [language]);
  const locale = language === 'en' ? 'en-US' : 'uk-UA';
  return <LocaleContext.Provider value={{ language, setLanguage, t: translator(language), locale }}>
    <Arena language={language} />
  </LocaleContext.Provider>;
}

function Arena({ language }) {
  const [broadcast, setBroadcast] = useState(initialParams.get('view') === 'broadcast');
  const [replay, setReplay] = useState(null);
  const frames = useRef(initialDemo ? [initialState] : []);
  const enterBroadcast = () => { setBroadcast(true); setParam('view', 'broadcast'); };
  const exitBroadcast = useCallback(() => {
    setBroadcast(false);
    setReplay(null);
    setParam('view', '');
  }, []);
  useEffect(() => {
    if (!broadcast) return;
    const escape = event => { if (event.key === 'Escape') exitBroadcast(); };
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [broadcast, exitBroadcast]);

  useEffect(() => {
    if (!replay || replay.index >= replay.hand.frames.length - 1) return;
    const frame = replay.hand.frames[replay.index];
    const readingLength = (frame.decision?.reason?.length || 0) + (frame.decision?.read?.text?.length || 0);
    const delay = Math.max(2400, Math.min(12000, 1800 + readingLength * 50));
    const timer = setTimeout(() => setReplay(prev => prev && { ...prev, index: prev.index + 1 }), delay);
    return () => clearTimeout(timer);
  }, [replay]);
  const [theme, setTheme] = useState(() => {
    const saved = localStorage.getItem('poker_theme');
    return Object.hasOwn(THEME_CONFIGS, saved) ? saved : 'classic';
  });
  const [gameState, setGameState] = useState(initialState);
  const previous = useRef(initialState);
  const serial = useRef(0);
  const [handId, setHandId] = useState(initialDemo ? 1 : 0);
  const [handHistory, setHandHistory] = useState([]);
  const [logs, setLogs] = useState([]);
  const [flyingChips, setFlyingChips] = useState([]);
  const chipTimeout = useRef(null);
  const sound = useSoundEngine();

  useEffect(() => { localStorage.setItem('poker_theme', theme); }, [theme]);
  useEffect(() => () => clearTimeout(chipTimeout.current), []);

  const addLog = useCallback((text, type = 'system', player = '', decision = null, values) => {
    if (!text) return;
    const item = { id: ++serial.current, timestamp: Date.now(), text, type, player, decision, values };
    setLogs(prev => [...prev, item]);
  }, []);

  const onSnapshot = useCallback((next) => {
    const prev = previous.current;
    const newHand = next.stage === 'Pre-flop' && (prev.stage !== next.stage || prev.hands_played !== next.hands_played);
    if (newHand || next.stage === 'Waiting') frames.current = [];
    if (!newHand && !next.decision && prev.decision && next.hands_played > 0 && next.hands_played === prev.hands_played) {
      next = { ...next, decision: prev.decision };
    }
    if (newHand || next.stage !== prev.stage || next.decision?.id !== prev.decision?.id ||
        (next.result && next.result !== prev.result)) {
      frames.current.push(next);
    }
    previous.current = next;
    setGameState(next);
    if (newHand) setHandId(id => id + 1);

    const chips = [];
    if (next.stage !== prev.stage && !newHand) {
      next.players?.forEach((player, seat) => {
        if (prev.players?.[seat]?.current_bet > 0 && player.current_bet === 0) {
          chips.push({ id: ++serial.current, type: 'collect', seat });
        }
      });
    }
    if (next.stage === 'Showdown' && next.result && (prev.stage !== 'Showdown' || !prev.result)) {
      const hand = { id: ++serial.current, frames: frames.current.slice(), demo: next.decision?.source === 'sim', result: next.result, pot: next.total_pot,
        board: next.board?.map(c => `${RANK_MAP[c.Rank] || c.Rank}${c.Suit}`).join('  '),
        blinds: next.current_blinds, timestamp: Date.now() };
      setHandHistory(history => [hand, ...history].slice(0, 20));
      addLog(next.result, 'winner');
      const winner = next.players?.findIndex(p => p.status === 'Winner!' || (next.result.startsWith(p.name + ' виграє') || next.result.startsWith(p.name + ' wins')));
      if (winner >= 0) chips.push({ id: ++serial.current, type: 'win', seat: winner });
    }
    if (chips.length) {
      clearTimeout(chipTimeout.current);
      setFlyingChips(chips);
      chipTimeout.current = setTimeout(() => setFlyingChips([]), 650);
    }
  }, [addLog]);

  const sim = useSimulation({ onSnapshot, addLog, playSound: sound.play, initialDemo });
  const live = useWebSocket({ language, onSnapshot, addLog, playSound: sound.play, isSimulating: sim.isSimulating });
  const { isSimulating, isSimPaused, restartSimulation } = sim;
  useEffect(() => {
    if (!broadcast || replay || !isSimulating || isSimPaused || gameState.stage !== 'Showdown') return;
    const timer = setTimeout(restartSimulation, 8500);
    return () => clearTimeout(timer);
  }, [broadcast, replay, isSimulating, isSimPaused, gameState.stage, restartSimulation]);

  function switchMode() {
    clearTimeout(chipTimeout.current);
    setFlyingChips([]);
    setHandHistory([]);
    setHandId(0);
    setLogs([]);
    previous.current = INITIAL_GAME_STATE;
    setGameState(INITIAL_GAME_STATE);
    frames.current = [];
    setParam('demo', sim.isSimulating ? '' : '1');
    sim.toggleSimulation();
  }
  function openReplay(hand) {
    setReplay({ hand, index: 0, isDemo: sim.isSimulating });
    enterBroadcast();
  }
  if (broadcast) {
    return <Broadcast state={replay ? replay.hand.frames[replay.index] : gameState}
      handId={handId} isDemo={replay ? replay.isDemo : sim.isSimulating} connection={live.connectionStatus}
      replay={Boolean(replay)} flyingChips={replay ? [] : flyingChips} exit={exitBroadcast} />;
  }
  return (
    <main className={`arena ${THEME_CONFIGS[theme].bodyClass}`}>
      <div className="arena-shell">
        <Header onBroadcast={enterBroadcast} theme={theme} setTheme={setTheme} {...sound} {...live} isSimulating={sim.isSimulating}
          toggleSimulation={switchMode} addLog={addLog} playSound={sound.play} />
        <StatusBoard gameState={gameState} themeName={THEME_CONFIGS[theme].name} />
        <AdminPanel key={live.serverUrl} gameState={gameState} isSimulating={sim.isSimulating} isSimPaused={sim.isSimPaused}
          setIsSimPaused={sim.setIsSimPaused} {...live} />
        <div className="arena-layout">
          <PokerTable gameState={gameState} handId={handId} flyingChips={flyingChips}
            isSimulating={sim.isSimulating} restartSimulation={sim.restartSimulation} nextStep={sim.nextStep}
            isPaused={sim.isSimPaused} togglePause={() => sim.setIsSimPaused(v => !v)} />
          <Sidebar onReplay={openReplay} gameState={gameState} handHistory={handHistory} logs={logs} clearLogs={() => setLogs([])} />
        </div>

      </div>
    </main>
  );
}
