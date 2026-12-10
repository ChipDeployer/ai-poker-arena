import { useLocale } from '../../lib/locale';
import Card from '../cards/Card';
import CardPlaceholder from '../cards/CardPlaceholder';

export default function BoardCards({ board, pot }) {
  const { t, locale } = useLocale();
  return (
    <div id="board-center-cards" className="board">
      <div className="pot">
        <span className="pot-towers" aria-hidden="true"><i className="pot-chip" /><i className="pot-chip" /></span>
        {t("Банк")} <strong id="pot-label" key={pot}>{pot.toLocaleString(locale)}</strong>
      </div>
      <div className="board-cards" aria-label={t("Спільні карти")}>
        {Array.from({ length: 5 }, (_, i) => {
          const card = board?.[i];
          return card ? <Card key={`${i}-${card.Suit}-${card.Rank}`} suit={card.Suit} rank={card.Rank} />
            : <CardPlaceholder key={i} index={i} />;
        })}
      </div>
    </div>
  );
}
