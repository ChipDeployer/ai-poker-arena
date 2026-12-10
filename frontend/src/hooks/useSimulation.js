import { useCallback, useEffect, useRef, useState } from 'react';
import { SIM_DECISIONS, SIM_GAME_STEPS } from '../lib/simulation-data';
import { STAGE_NAMES } from '../lib/constants';

export function useSimulation({ onSnapshot, addLog, playSound, initialDemo = false }) {
  const [isSimulating, setIsSimulating] = useState(initialDemo);
  const [isSimPaused, setIsSimPaused] = useState(false);
  const step = useRef(0);
  const hand = useRef(initialDemo ? 1 : 0);
  const first = SIM_GAME_STEPS[0];
  const snapshot = useRef(first);
  const timeLeft = useRef(first.players[first.active_player_index].time_left);

  const showStep = useCallback((index) => {
    const previous = SIM_GAME_STEPS[step.current];
    const state = SIM_GAME_STEPS[index];
    step.current = index;
    const actor = state.players[state.active_player_index];
    timeLeft.current = actor?.time_left ?? 0;
    if (index === 0) hand.current++;
    let decision = null;
    if (!index || state.stage !== previous.stage) addLog(STAGE_NAMES[state.stage], 'stage');
    if (index) {
      const player = previous.players[previous.active_player_index].name;
      const [action, reason, read] = SIM_DECISIONS[index - 1];
      decision = { id: `demo-${hand.current}-${index}`, player, action, reason, read, source: 'sim',
        street: previous.stage, pot_before: previous.total_pot };
      addLog(action, 'decision', player, decision);
    }
    snapshot.current = { ...state, hands_played: hand.current, decision };
    onSnapshot(snapshot.current);
    playSound(state.stage === 'Showdown' ? 'winner' : 'card');
  }, [onSnapshot, addLog, playSound]);

  const restartSimulation = useCallback(() => {
    setIsSimPaused(false);
    showStep(0);
  }, [showStep]);

  const nextStep = useCallback(() => {
    if (isSimulating) showStep((step.current + 1) % SIM_GAME_STEPS.length);
  }, [isSimulating, showStep]);

  useEffect(() => {
    if (!isSimulating || isSimPaused) return;
    const timer = setInterval(() => {
      const state = snapshot.current;
      const idx = state.active_player_index;
      if (idx < 0) return;
      timeLeft.current = Math.max(0, timeLeft.current - 1);
      if (timeLeft.current === 0) nextStep();
      else onSnapshot({ ...state, hands_played: hand.current, players: state.players.map((p,i) => i === idx ? { ...p, time_left: timeLeft.current } : p) });
    }, 1000);
    return () => clearInterval(timer);
  }, [isSimulating, isSimPaused, nextStep, onSnapshot]);

  function toggleSimulation() {
    setIsSimulating(!isSimulating);
    if (!isSimulating) restartSimulation();
  }

  return { isSimulating, isSimPaused, setIsSimPaused, nextStep, restartSimulation, toggleSimulation };
}
