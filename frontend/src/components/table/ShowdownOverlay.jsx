import { useLocale } from '../../lib/locale';
import { Trophy, RotateCcw } from 'lucide-react';

export default function ShowdownOverlay({ gameState, isSimulating, restartSimulation }) {
  const { t } = useLocale();
  if (!['Showdown', 'Tournament Over'].includes(gameState.stage) || !gameState.result) return null;
  return (
    <div className="showdown" role="status">
      <Trophy aria-hidden="true" />
      <div><strong>{gameState.stage === 'Tournament Over' ? t("Чемпіон столу") : t("Результат роздачі")}</strong><p>{(isSimulating ? t(gameState.result) : gameState.result).replace(/^🏆\s*/, '')}</p></div>
      {isSimulating && <button id="sim-restart-btn" className="subtle-button" onClick={restartSimulation}><RotateCcw /> {t("Почати знову")}</button>}
    </div>
  );
}
