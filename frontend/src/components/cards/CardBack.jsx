import { useLocale } from '../../lib/locale';
export default function CardBack() {
  const { t } = useLocale();
  return <span className="card-back card-sm" role="img" aria-label={t("Закрита карта")}><i>♠</i></span>;
}
