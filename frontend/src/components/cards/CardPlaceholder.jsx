import { useLocale } from '../../lib/locale';
export default function CardPlaceholder({ index }) {
  const { t } = useLocale();
  const street = index < 3 ? t("Флоп") : index === 3 ? t("Терн") : t("Рівер");
  return <span className="card-slot card-lg" aria-label={t("Очікування: {street}", {street})}><span aria-hidden="true">◇</span></span>;
}
