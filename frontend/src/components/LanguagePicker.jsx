import { useLocale } from '../lib/locale';

export default function LanguagePicker({ compact = false }) {
  const { language, setLanguage, t } = useLocale();
  const label = t('Мова столу й пояснень');
  return <label className={compact ? 'language-picker compact' : 'language-picker'}>
    {!compact && <span>{label}</span>}
    <select aria-label={label} value={language} onChange={event => setLanguage(event.target.value)}>
      <option value="uk" lang="uk">{compact ? 'UK' : 'Українська'}</option>
      <option value="en" lang="en">{compact ? 'EN' : 'English'}</option>
    </select>
  </label>;
}
