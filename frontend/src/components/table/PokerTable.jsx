import { useLocale } from '../../lib/locale';
import { ChevronRight, Pause, Play, Spade } from 'lucide-react';
import { STAGE_NAMES } from '../../lib/constants';
import BoardCards from './BoardCards';
import PlayerSeat from './PlayerSeat';
import ShowdownOverlay from './ShowdownOverlay';
import FlyingChips from '../effects/FlyingChips';

export default function PokerTable({ gameState, handId, flyingChips, isSimulating, restartSimulation, nextStep, isPaused, togglePause, broadcast = false }) {
  const { t } = useLocale();
  const players = gameState.players || [];
  const actor = players[gameState.active_player_index];
  const positions = isSimulating ? { dealer: 1, small_blind: 2, big_blind: 0 } : gameState.positions;
  const stage = t(STAGE_NAMES[gameState.stage] || gameState.stage);
  const handNumber = gameState.hands_played || handId;
  return (
    <section className="table-panel" aria-label={t("Ігровий стіл")}>
      {!broadcast && <div className="table-bar">
        <span className="table-label"><Spade /> {handNumber ? t("Роздача №{n}", {n: handNumber}) : t("Турнірний стіл")}</span>
        <span className="street" id="stage-label">{stage}</span>
      </div>}
      <div className="scene" data-players={players.length}>
        <div className="felt-rail" aria-hidden="true"><div className="felt"><i /></div></div>
        <BoardCards board={gameState.board} pot={gameState.total_pot ?? 0} />
        {players.map((p,i) => {
          const role = [positions?.dealer === i && 'D', positions?.small_blind === i && 'SB', positions?.big_blind === i && 'BB'].filter(Boolean).join('/');
          return <PlayerSeat broadcast={broadcast} key={p.name} idx={i} player={p} gameState={gameState} role={role} handId={handId} isSimulating={isSimulating} />;
        })}
        <FlyingChips flyingChips={flyingChips} />
      </div>
      {!broadcast && <><ShowdownOverlay gameState={gameState} isSimulating={isSimulating} restartSimulation={restartSimulation} />
      <div className="turn-strip">
        <div><i className={actor ? 'turn-light on' : 'turn-light'} />
          {actor ? <>{t("Хід")} <strong>{actor.name}</strong></>
            : gameState.stage === 'Showdown' ? t("Роздачу завершено") : gameState.stage === 'Tournament Over' ? t("Турнір завершено") : t("Очікування ходу")}
        </div>
        {isSimulating && <div className="playback">
          <button id="sim-pause-btn" className="icon-button" aria-label={isPaused ? t("Продовжити демо") : t("Призупинити демо")} onClick={togglePause}>{isPaused ? <Play /> : <Pause />}</button>
          <button id="sim-next-step-btn" className="subtle-button" onClick={nextStep}>{t("Далі")} <ChevronRight /></button>
        </div>}
      </div></>}
    </section>
  );
}
