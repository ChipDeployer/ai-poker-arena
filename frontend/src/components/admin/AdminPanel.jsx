import { useLocale } from '../../lib/locale';
import { hasSavedKey, saveKey, readKey, forgetKey } from '../../lib/saved-keys';
import LanguagePicker from '../LanguagePicker';
import { useEffect, useRef, useState } from 'react';
import { ChevronRight, KeyRound, Pause, Play, Settings2, X } from 'lucide-react';

function TournamentForm({ providers, serverUrl, draft, onStart, onClose }) {
  const { t, language } = useLocale();
  const [selected, setSelected] = useState(providers.some(p => p.id === draft?.provider) ? draft.provider : providers[0].id);
  const provider = providers.find(p => p.id === selected);
  const [models, setModels] = useState(() => (draft?.provider === selected ? draft.models : provider.models || []).join('\n'));
  const keyField = useRef(null);
  const [error, setError] = useState('');
  const socket = new URL(serverUrl);
  const secure = socket.protocol === 'wss:' || ['localhost', '127.0.0.1', '[::1]'].includes(socket.hostname);

  const scope = JSON.stringify([socket.href, provider.id, provider.base_url]);
  const [stored, setStored] = useState(null);
  const [busy, setBusy] = useState(false);
  const saved = stored?.scope === scope && stored.saved;
  const storageError = 'Не вдалося відкрити сховище ключів цього браузера.';
  useEffect(() => {
    let current = true;
    hasSavedKey(scope).then(saved => {
      if (current) setStored({ scope, saved });
    }).catch(() => {
      if (current) { setError(storageError); setStored({ scope, saved: false }); }
    });
    return () => { current = false; };
  }, [scope]);

  async function removeKey() {
    setBusy(true);
    try {
      await forgetKey(scope);
      setStored({ scope, saved: false });
      keyField.current.value = '';
      setError('');
    } catch { setError(storageError); }
    finally { setBusy(false); }
  }

  async function submit(event) {
    event.preventDefault();
    const ids = models.split('\n').map(value => value.trim()).filter(Boolean);
    if (ids.length < 2 || ids.length > 5 || new Set(ids).size !== ids.length || ids.some(id => /\s/.test(id) || id.length > 160)) {
      setError('Введіть від 2 до 5 різних ID моделей, кожен на окремому рядку.');
      return;
    }
    const key = keyField.current.value.trim();
    if ((key || saved) && !secure) {
      setError('Для передачі ключа відкрийте стіл через HTTPS або на localhost.');
      return;
    }
    setBusy(true);
    try {
      if (key) await saveKey(scope, key);
      const credential = key || (saved ? await readKey(scope) : '');
      if (keyField.current?.isConnected && onStart({ provider: selected, api_key: credential, models: ids, language })) onClose();
    } catch { setError(storageError); }
    finally { setBusy(false); }
  }

  return <form className="tournament-form" onSubmit={submit}>
    <div className="setup-title"><h2 id="setup-title">{t("Новий турнір")}</h2>
      <button type="button" className="icon-button" onClick={onClose} aria-label={t("Закрити")}><X /></button></div>
    <LanguagePicker />
    <fieldset disabled={busy}>
    <label htmlFor="provider">{t("Провайдер")}</label>
    <select id="provider" value={selected} onChange={e => {
      const next = providers.find(p => p.id === e.target.value);
      setSelected(next.id); setModels((next.models || []).join('\n')); setError('');
      keyField.current.value = '';
    }}>{providers.map(p => <option key={p.id} value={p.id}>{t(p.name)}</option>)}</select>
    <small>{provider.base_url}</small>
    <label htmlFor="provider-key"><KeyRound /> {t("API-ключ")}</label>
    <input ref={keyField} type="password" id="provider-key" autoComplete="off" spellCheck={false}
      required={!saved && !provider.has_key && selected !== 'custom'} placeholder={saved ? t("Збережений ключ · введіть новий для заміни") : provider.has_key ? t("Використати ключ сервера") : selected === 'custom' ? t("Якщо потрібен провайдеру") : t("Вставте ключ провайдера")} />
    <small>{t("Ключ зберігається в цьому браузері для {host} та вибраного провайдера.", {host: socket.host})}</small>
    {saved && <button className="forget-key" type="button" onClick={removeKey}>{t("Забути ключ")}</button>}
    <label htmlFor="roster">{t("Моделі за столом")}</label>
    <textarea id="roster" rows="5" spellCheck={false} value={models} onChange={e => setModels(e.target.value)} required />
    <small>{t("Від 2 до 5 учасників. Один ID моделі на рядок.")}</small>
    {error && <p role="alert">{t(error)}</p>}
    <button className="primary-button" disabled={stored?.scope !== scope}><Play /> {t("Почати турнір")}</button>
    </fieldset>
  </form>;
}

export default function AdminPanel({ gameState, isSimulating, sendAdminCommand, isSimPaused, setIsSimPaused,
  providers, connectionStatus, serverUrl }) {
  const { t } = useLocale();
  const dialog = useRef(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(null);
  const idle = ['Offline', 'Waiting', 'Tournament Over'].includes(gameState.stage);
  const connected = connectionStatus === 'CONNECTED';
  const ready = connected && providers.length > 0;
  const close = () => dialog.current?.close();
  const active = !idle && connected;
  const controls = isSimulating || active;
  function playback(action) {
    if (isSimulating) setIsSimPaused(action === 'pause');
    else sendAdminCommand(action);
  }
  return <section className="tournament-controls" aria-label={t("Керування турніром")}>
    <div className="control-row">
      <span className="control-label"><Settings2 />{isSimulating ? t("Демонстраційна роздача") : active ? t("Турнір триває") : t("Живий турнір")}</span>
      {controls ? <div className="control-actions">
        <button className="subtle-button" disabled={isSimulating && !isSimPaused} onClick={() => playback('resume')}><Play /> {t("Продовжити")}</button>
        <button className="subtle-button" disabled={isSimulating && isSimPaused} onClick={() => playback('pause')}><Pause /> {t("Пауза")}</button>
      </div> : <button className="primary-button" disabled={!ready} onClick={() => {
        setEditing(true); dialog.current.showModal();
      }}>{t("Налаштувати турнір")} <ChevronRight /></button>}
    </div>
    {!isSimulating && !active && !ready && <small>{connected ? t("Очікуємо налаштувань від сервера гри.") : t("Для живої гри підключіть сервер у налаштуваннях столу.")}</small>}
    {!isSimulating && gameState.setup_error && <p className="setup-error" role="alert">{gameState.setup_error}</p>}
    <dialog ref={dialog} aria-labelledby="setup-title" onClose={() => setEditing(false)}>
      {editing && ready && !isSimulating ? <TournamentForm providers={providers} serverUrl={serverUrl}
        draft={draft} onStart={setup => {
          setDraft({ provider: setup.provider, models: setup.models });
          return sendAdminCommand('start_tournament', setup);
        }} onClose={close} />
        : editing && <div className="tournament-form"><p>{t("З’єднання з сервером втрачено.")}</p><button onClick={close}>{t("Закрити")}</button></div>}
    </dialog>
  </section>;
}
