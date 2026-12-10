// Global parsed log utility
const parseLogMessage = (logText) => {
  if (!logText) return null;

  if (logText.startsWith('===')) {
    return {
      type: 'separator',
      text: logText.replace(/===/g, '').trim()
    };
  }
  
  if (logText.startsWith('🏆')) {
    return {
      type: 'winner',
      text: logText.replace('🏆', '').trim()
    };
  }

  if (logText.startsWith('🤖')) {
    const match = logText.match(/^🤖\s*([^:]+):\s*(.*)/);
    if (match) {
      return {
        type: 'thought',
        name: match[1].trim(),
        content: match[2].trim()
      };
    }
  }

  if (logText.startsWith('➔')) {
    const match = logText.match(/^➔\s*([^\s]+(?:\s+[^\s]+)*?)\s*робить:\s*(.*)/);
    if (match) {
      return {
        type: 'action',
        name: match[1].trim(),
        content: match[2].trim()
      };
    }
  }
  
  return {
    type: 'system',
    content: logText
  };
};

export { parseLogMessage };

export function playerMonogram(name = '') {
  const word = name.split(' ')[0];
  return (word.match(/[A-Z]/g)?.slice(0, 2).join('') || word.slice(0, 2)).toUpperCase();
}

export function playerStatus(player, stage, isSimulating) {
  if (player.is_busted) return 'Вибув';
  if (player.status === 'Winner!') return 'Перемога';
  if (player.status === 'Revealed') return 'Відкрито';
  const inHand = ['Pre-flop', 'Flop', 'Turn', 'River', 'Showdown'].includes(stage);
  if (player.status === 'Fold' || (inHand && !isSimulating && player.is_active === false)) return 'Фолд';
  if (inHand && player.stack === 0) return 'Ол-ін';
  return player.status || '';
}
