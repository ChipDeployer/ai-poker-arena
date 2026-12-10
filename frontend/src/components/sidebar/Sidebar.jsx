import ThoughtStream from './ThoughtStream';
import Leaderboard from './Leaderboard';
import HandHistory from './HandHistory';

export default function Sidebar({ gameState, handHistory, logs, clearLogs, onReplay }) {
  return (
    <aside className="side-rail">
      <ThoughtStream logs={logs} clearLogs={clearLogs} activeName={gameState.players?.[gameState.active_player_index]?.name} />
      <Leaderboard players={gameState.players} activePlayerIndex={gameState.active_player_index} />
      <HandHistory handHistory={handHistory} onReplay={onReplay} />
    </aside>
  );
}
