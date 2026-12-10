import { useLocale } from '../../lib/locale';
import { History, ChevronDown, RotateCcw } from 'lucide-react';

export default function HandHistory({ handHistory, onReplay }) {
  const { t, locale } = useLocale();
  return (
    <details className="side-card history">
      <summary id="hand-history-toggle"><History /> {t("Історія роздач")} <span>{handHistory.length}</span><ChevronDown /></summary>
      <div>{handHistory.length ? handHistory.map(hand => (
        <article key={hand.id}><p>{(hand.demo ? t(hand.result) : hand.result).replace(/^🏆\s*/, '')}</p>
          <small>{new Date(hand.timestamp).toLocaleTimeString(locale)} · {t("Банк")} {hand.pot.toLocaleString(locale)} · {t("Блайнди")} {hand.blinds}</small>
          {hand.board && <strong>{hand.board}</strong>}
          {hand.frames?.length > 1 && <button className="subtle-button replay-button" onClick={() => onReplay(hand)}><RotateCcw /> {t("Повтор роздачі")}</button>}</article>
      )) : <p>{t("Тут з’являться завершені роздачі.")}</p>}</div>
    </details>
  );
}
