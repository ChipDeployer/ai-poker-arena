import { useLocale } from '../../lib/locale';
import LanguagePicker from '../LanguagePicker';
import { CircleDot, History, Radio, Spade, Trophy } from 'lucide-react';
import PokerTable from '../table/PokerTable';
import Card from '../cards/Card';
import { STAGE_NAMES } from '../../lib/constants';
import { actionLabel, sourceLabel } from '../../lib/decision';
import './broadcast.css';

const streets = ['Pre-flop', 'Flop', 'Turn', 'River'];


export default function Broadcast({ state, handId, isDemo, connection, replay, flyingChips, exit }) {
  const { t, locale } = useLocale();
  const number = state.hands_played || handId;
  const connected = connection === 'CONNECTED';
  const available = isDemo || replay || connected;
  const decision = available ? state.decision : null;
  const speaker = state.players?.find(p => p.name === decision?.player);
  const next = state.players?.[state.active_player_index];
  const finished = state.stage === 'Tournament Over' || state.stage === 'Showdown';
  const result = available && finished ? (isDemo ? t(state.result) : state.result)?.replace(/^🏆\s*/, '') : '';
  const simulated = isDemo || decision?.source === 'sim';
  const status = replay ? (simulated ? t("Повтор демо") : t("Повтор")) : simulated ? t("Демо") : !connected ?
    (connection === 'CONNECTING' ? t("З’єднання") : t("Офлайн")) : ['Waiting', 'Offline'].includes(state.stage) ? t("Очікування") : t("Наживо");
  const cards = (speaker?.cards || []).filter(c => c.Rank > 0);
  const routine = decision?.source === 'error' || decision?.source === 'timeout';
  const action = decision ? actionLabel(decision.action, t) : '';
  const showQuote = decision?.reason && !routine;
  const stage = t(STAGE_NAMES[state.stage] || state.stage);
  const stageIndex = finished ? streets.length : streets.indexOf(state.stage);
  return <main className="arena theme-classic broadcast">
    <div className="air-shell">
      <header className="air-header">
        <button type="button" className="air-brand" onClick={exit} title={t("Повернутися до столу (Esc)")} aria-label={t("Повернутися до керування столом")}>
          <span className="air-mark"><Spade fill="currentColor" /></span>
          <span>Poker <i>Arena</i></span>
        </button>
        <LanguagePicker compact />
        <span className="air-status" data-live={status === t('Наживо')}>{replay ? <History /> : <Radio />}{status}</span>
        <div className="air-score"><span>{t("Блайнди")}</span><b>{state.current_blinds || '—'}</b></div>
        <div className="air-score"><span>{t("Роздача")}</span><b>{number ? '№ ' + number : '—'}</b></div>
      </header>
      <div className="air-body">
        <section className="air-stage" aria-label={t("Стіл і хід роздачі")}>
          <div className="air-stage-head"><span className="air-game">{t("Техаський холдем")}</span>
            <ol className="air-streets" aria-label={t("Вулиці роздачі")}>{streets.map((street, index) =>
              <li key={street} aria-current={street === state.stage ? 'step' : undefined} data-past={index < stageIndex}>{t(STAGE_NAMES[street])}</li>
            )}</ol>
          </div>
          <PokerTable broadcast gameState={state} handId={number} flyingChips={flyingChips} isSimulating={isDemo} />
          <div className="air-turn" data-result={Boolean(result)}>
            {result ? <><Trophy /><span>{result}</span></> : next && available ?
              <><CircleDot /><span>{t("Хід за столом")}</span><b>{next.name}</b></> :
              <><CircleDot /><span>{available ? stage : t("Очікуємо на з’єднання зі столом")}</span></>}
          </div>
        </section>
        <section className="air-feature" aria-label={t("Рішення моделі")} aria-live="polite" aria-atomic="true">
          <div className="air-feature-top"><span><i />{routine ? t("Хід сервера") : t("Рішення за столом")}</span>
            {decision?.street && <span>{t(STAGE_NAMES[decision.street] || decision.street)}</span>}
          </div>
          {decision ? <div className="air-decision" key={decision.id}>
            <div className="air-player">
              <h1>{decision.player}</h1>
              {cards.length === 2 && !decision.action.startsWith('FOLD') && <div className="air-pocket" aria-label={t("Карти гравця")}>
                {cards.map(({ Suit, Rank }) => <Card key={Suit + Rank} rank={Rank} suit={Suit} size="sm" />)}
              </div>}
            </div>
            <p className="air-action">{action}</p>
            {showQuote && <blockquote>{decision.source === 'sim' ? t(decision.reason) : decision.reason}</blockquote>}
            {routine && <p className="air-system">{sourceLabel(decision.source, t)}</p>}
            {decision.read && <aside className="air-read"><h2><History /> {t("З історії гри ·")} {decision.read.player}</h2><p>{decision.source === 'sim' ? t(decision.read.text) : decision.read.text}</p></aside>}
            {decision.pot_before != null && <p className="air-price"><span>{t("Банк до ходу")}</span><strong>{decision.pot_before.toLocaleString(locale)}</strong></p>}
          </div> : <div className="air-wait">
            {result ? <Trophy /> : <Spade />}
            <h1>{state.setup_error ? t("Турнір зупинено") : result ? t("Результат") : available && next ? next.name : t("До першого ходу")}</h1>
            <p>{state.setup_error || result || (available && next ? t("Обирає дію") : available ? t("Очікуємо на рішення") : t("Стіл офлайн"))}</p>
          </div>}
        </section>
      </div>

    </div>
  </main>;
}
