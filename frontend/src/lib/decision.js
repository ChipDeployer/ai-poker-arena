const sources = { timeout: 'Час вичерпано', error: 'Резервний хід', sim: 'Симуляція' };
const actions = { CHECK: 'Чек', FOLD: 'Фолд', CALL: 'Кол', BET: 'Ставка', 'RAISE TO': 'Рейз до' };

export function actionLabel(action, t) {
  return action.replace(/^(RAISE TO|CHECK|FOLD|CALL|BET)\b/, key => t(actions[key])).replace(' (ALL-IN)', ' · ' + t('ол-ін'));
}

export function sourceLabel(source, t) {
  return t(sources[source] || '');
}

export function decisionFromSnapshot(current, previous) {
  if (current.decision) {
    return current.decision.id !== previous.decision?.id ? current.decision : null;
  }
  // Older servers send both fields in the same result snapshot.
  if (!current.last_action || current.last_action.startsWith('===') ||
      current.active_player_index < 0 || current.last_action === previous.last_action && current.last_thought === previous.last_thought) return null;
  const player = current.players?.[current.active_player_index]?.name;
  if (!player) return null;
  const action = current.last_action.startsWith(player + ' ') ? current.last_action.slice(player.length + 1) : current.last_action;
  return { player, action, reason: current.last_thought || '', source: 'legacy' };
}

export function journalLine(log, t) {
  const d = log.decision;
  if (!d) return t(log.text, log.values);
  return [d.player, actionLabel(d.action, t), sourceLabel(d.source, t), d.source === 'sim' ? t(d.reason) : d.reason, d.source === 'sim' ? t(d.read?.text) : d.read?.text].filter(Boolean).join(' · ');
}
