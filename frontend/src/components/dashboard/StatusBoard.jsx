import { useLocale } from '../../lib/locale';
import { Layers, Timer } from 'lucide-react';

export default function StatusBoard({ gameState, themeName }) {
  const { t } = useLocale();
  return (
    <section className="table-heading">
      <div><p className="eyebrow">{t("Техаський холдем")} <span>◆</span> Sit &amp; Go</p><h1>{themeName}</h1></div>
      <dl className="metrics">
        <div><dt><Layers /> {t("Блайнди")}</dt><dd id="blinds-label">{gameState.current_blinds || '—'}</dd></div>
        <div><dt><Timer /> {t("До підвищення")}</dt><dd id="blinds-timer-label">{gameState.blinds_timer ?? '—'} <small>{t("розд.")}</small></dd></div>
      </dl>
    </section>
  );
}
