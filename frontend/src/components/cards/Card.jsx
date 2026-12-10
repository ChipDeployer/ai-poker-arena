import { RANK_MAP, SUIT_MAP } from '../../lib/constants';

// Each pair is a printed pip position, in percent of the central print area.
const corners = [[20, 12], [80, 12], [20, 88], [80, 88]];
const six = [...corners, [20, 50], [80, 50]];
const eight = [...corners, [20, 37], [80, 37], [20, 63], [80, 63]];
const pipLayout = {
  2: [[50, 12], [50, 88]],
  3: [[50, 12], [50, 50], [50, 88]],
  4: corners,
  5: [...corners, [50, 50]],
  6: six,
  7: [...six, [50, 31]],
  8: [...six, [50, 31], [50, 69]],
  9: [...eight, [50, 50]],
  10: [...eight, [50, 24], [50, 76]]
};

export default function Card({ suit, rank, size = 'lg' }) {
  const value = RANK_MAP[rank] || rank;
  const pips = size === 'lg' && pipLayout[rank];
  const court = size === 'lg' && rank >= 11 && rank <= 13;
  return (
    <span className={`playing-card card-${size}`} data-red={Boolean(SUIT_MAP[suit]?.isRed)}
      role="img" aria-label={`${value}${suit}`}>
      <span className="card-index" aria-hidden="true">{value}<small>{suit}</small></span>
      {pips ? <span className="pip-field" aria-hidden="true">
        {pips.map(([x, y]) => <i key={`${x}-${y}`} className={y > 50 ? 'inverted' : ''}
          style={{ left: `${x}%`, top: `${y}%` }}>{suit}</i>)}
      </span> : court ? <span className="court-print" data-rank={value} aria-hidden="true" />
        : <span className="card-pip" aria-hidden="true">{suit}</span>}
      <span className="card-index card-inverted" aria-hidden="true">{value}<small>{suit}</small></span>
    </span>
  );
}
