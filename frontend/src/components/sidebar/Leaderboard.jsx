import { useLocale } from '../../lib/locale';
import { Users } from 'lucide-react';
import { playerMonogram } from '../../lib/utils';

export default function Leaderboard({ players, activePlayerIndex }) {
  const { t, locale } = useLocale();
  const ranked = (players || []).map((player, idx) => ({ player, idx })).sort((a,b) => b.player.stack - a.player.stack);
  return (
    <section className="side-card standings">
      <h2><Users /> {t("Стеки гравців")}</h2>
      <ol>{ranked.map(({ player, idx }, rank) => (
        <li key={player.name} data-active={idx === activePlayerIndex}>
          <span className="rank">{rank + 1}</span><span className="mini-avatar" aria-hidden="true">{playerMonogram(player.name)}</span>
          <span>{player.name}</span><b>{(player.stack ?? 0).toLocaleString(locale)}</b>
        </li>
      ))}</ol>
    </section>
  );
}
