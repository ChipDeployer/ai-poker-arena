import { useLocale } from '../../lib/locale';
import LanguagePicker from '../LanguagePicker';
import { Play, Square, Settings2, Tv2, Spade, Volume2, VolumeX } from 'lucide-react';
import { THEME_CONFIGS } from '../../lib/constants';

export default function Header({
  onBroadcast, theme, setTheme, serverIP, setServerIP, handleReconnect, connectionStatus,
  isAutoReconnecting, reconnectAttempt, maxReconnectAttempts, isMuted, setIsMuted,
  volume, setVolume, isSimulating, toggleSimulation, addLog, playSound
}) {
  const { t } = useLocale();
  const mode = isSimulating ? t("Демо") : connectionStatus === 'CONNECTED' ? t("Наживо")
    : connectionStatus === 'CONNECTING' || isAutoReconnecting ? t("З’єднання…") : t("Офлайн");

  return (
    <header className="masthead">
      <div className="brand">
        <span className="brand-chip" aria-hidden="true"><Spade /></span>
        <span id="main-title">Poker Arena</span>
      </div>
      <div className="top-controls">
        <span id="conn-status-badge" className="mode" data-live={connectionStatus === 'CONNECTED' && !isSimulating}>
          <i />{mode}
        </span>
        <button id="simulation-toggle-btn" className="primary-button" onClick={toggleSimulation}>
          {isSimulating ? <Square /> : <Play />} {isSimulating ? t("Вийти з демо") : t("Запустити демо")}
        </button>
        <button className="subtle-button air-entry" onClick={onBroadcast} aria-label={t("Ефірний вигляд")} title={t("Ефірний вигляд")}><Tv2 /><span>{t("Ефірний вигляд")}</span></button>
        <details className="settings" onKeyDown={event => {
          if (event.key === 'Escape') {
            event.currentTarget.open = false;
            event.currentTarget.querySelector('summary').focus();
          }
        }}>
          <summary className="icon-button" aria-label={t("Налаштування")} title={t("Налаштування")}><Settings2 /></summary>
          <div className="settings-menu">
            <h2>{t("Налаштування")}</h2>
            <LanguagePicker />
            <fieldset><legend>{t("Стиль столу")}</legend>
              <div className="theme-options">{Object.entries(THEME_CONFIGS).map(([key, config]) => (
                <button id={`theme-btn-${key}`} key={key} aria-pressed={theme === key}
                  onClick={() => { setTheme(key); addLog("Тема: {value}", "system", "", null, {value: config.name}); playSound('stage'); }}>
                  <i className={`swatch swatch-${key}`} />{config.name}
                </button>
              ))}</div>
            </fieldset>
            <fieldset><legend>{t("Звук")}</legend><div className="setting-line">
              <button id="sound-toggle-btn" className="icon-button" onClick={() => setIsMuted(!isMuted)}
                aria-label={isMuted ? t("Увімкнути звук") : t("Вимкнути звук")}>{isMuted ? <VolumeX /> : <Volume2 />}</button>
              <input aria-label={t("Гучність")} type="range" min="0" max="1" step="0.1" value={volume} onChange={e => setVolume(Number(e.target.value))} />
            </div></fieldset>
            <form onSubmit={handleReconnect}><label htmlFor="server-ip-input">{t("Сервер гри")}</label>
              <div className="setting-line"><input id="server-ip-input" value={serverIP} onChange={e => setServerIP(e.target.value)} required />
                <button id="reconnect-btn" className="subtle-button" disabled={isSimulating}>{t("З’єднати")}</button></div>
              {isSimulating && <small>{t("Підключення відновиться після виходу з демо.")}</small>}
              {!isSimulating && isAutoReconnecting && <small>{t("Спроба {n} із {total}", {n: reconnectAttempt, total: maxReconnectAttempts})}</small>}
            </form>
          </div>
        </details>
      </div>
    </header>
  );
}
