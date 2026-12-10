import { useLocale } from '../../lib/locale';
import { useState } from 'react';
import { Activity, Copy, MessageSquare, Trash2 } from 'lucide-react';
import { actionLabel, journalLine, sourceLabel } from '../../lib/decision';
import { parseLogMessage } from '../../lib/utils';

export default function ThoughtStream({ logs, clearLogs, activeName }) {
  const { t, locale } = useLocale();
  const [showJournal, setShowJournal] = useState(false);
  const [copyStatus, setCopyStatus] = useState('');
  const decisions = logs.filter(log => log.type === 'decision' || log.type === 'winner');
  const entries = (showJournal ? logs : decisions).slice().reverse();
  async function copyLog() {
    try {
      await navigator.clipboard.writeText(logs.map(log => `[${new Date(log.timestamp).toLocaleTimeString(locale)}] ${journalLine(log, t)}`).join('\n'));
      setCopyStatus('Скопійовано');
    } catch {
      setCopyStatus('Копіювання недоступне');
    }
  }
  return (
    <section className="side-card stream">
      <h2><Activity /> {t("Перебіг роздачі")}</h2>
      <div className="stream-tabs" aria-label={t("Вміст стрічки")}>
        <button aria-pressed={!showJournal} onClick={() => setShowJournal(false)}>{t("Рішення ШІ")}</button>
        <button aria-pressed={showJournal} onClick={() => setShowJournal(true)}>{t("Журнал")}</button>
      </div>
      <div className="feed" key={showJournal}>
        {entries.length ? entries.map(log => {
          const parsed = parseLogMessage(t(log.text, log.values));
          const d = log.decision;
          return <article key={log.id} className="feed-entry" data-active={Boolean(activeName && log.player === activeName)}>
            <time>{new Date(log.timestamp).toLocaleTimeString(locale)}</time>
            <strong>{log.player || parsed.name || (log.type === 'winner' ? t("Результат") : '')}</strong>
            {d ? <>
              <span className="action-label">{actionLabel(d.action, t)}</span>
              {sourceLabel(d.source, t) && <small className="decision-source">{sourceLabel(d.source, t)}</small>}
              {d.reason && <p>{d.source === 'sim' ? t(d.reason) : d.reason}</p>}
              {d.read && <details className="decision-read"><summary>{t("↺ Враховано гру")} {d.read.player}</summary><p>{d.source === 'sim' ? t(d.read.text) : d.read.text}</p></details>}
            </> : <p>{parsed.content || parsed.text}</p>}
          </article>;
        }) : <div className="empty-feed"><MessageSquare /><p>{t("Очікуємо першого рішення")}</p><small>{t("Ходи моделей і пояснення з’являться під час гри.")}</small></div>}
      </div>
      {showJournal && <div className="feed-tools"><small role="status">{t(copyStatus) || t("Записів: {n}", {n: logs.length})}</small>
        <button className="icon-button" id="copy-terminal-btn" onClick={copyLog} aria-label={t("Скопіювати журнал")}><Copy /></button>
        <button className="icon-button" id="clear-terminal-btn" onClick={clearLogs} aria-label={t("Очистити журнал")}><Trash2 /></button></div>}
    </section>
  );
}
