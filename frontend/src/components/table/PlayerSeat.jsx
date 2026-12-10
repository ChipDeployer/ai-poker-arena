import { useLocale } from '../../lib/locale';
import Card from '../cards/Card';
import CardBack from '../cards/CardBack';
import { playerStatus, playerMonogram } from '../../lib/utils';

export default function PlayerSeat({ player, idx, gameState, role, handId, isSimulating, broadcast }) {
  const { t, locale } = useLocale();
  const active = gameState.active_player_index === idx;
  const status = playerStatus(player, gameState.stage, isSimulating);
  const cards = player.cards?.filter(card => card.Rank > 0) || [];
  const folded = status === 'Фолд' || status === 'Вибув';
  const labels = [role, active ? (broadcast ? t("Хід") : t("Хід · {n} с", {n: player.time_left ?? 0})) : t(status)].filter(Boolean);
  return (
    <div id={`player-seat-${idx}`} className="seat" data-seat={idx} data-speaker={broadcast && gameState.decision?.player === player.name} data-active={active} data-folded={folded}>
      <span className="seat-avatar" aria-hidden="true">{playerMonogram(player.name)}</span>
      <div className="seat-copy">
        <strong title={player.name}>{player.name}</strong>
        <span className="seat-stack"><i className="stack-chip" aria-hidden="true" />{(player.stack ?? 0).toLocaleString(locale)}</span>
      </div>
      <div className="pocket" key={handId}>
        {!folded && cards.length ? cards.map((card,i) => <Card key={i} suit={card.Suit} rank={card.Rank} size="sm" />)
          : !folded && <><CardBack /><CardBack /></>}
      </div>
      <div className="seat-detail">
        <span>{labels.join(' · ')}</span>
        {player.current_bet > 0 && <span className="seat-bet">{t("Ставка")} {player.current_bet}</span>}
      </div>
    </div>
  );
}
