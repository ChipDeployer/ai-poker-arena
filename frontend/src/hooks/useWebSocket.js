import { useEffect, useRef, useState } from 'react';

import { decisionFromSnapshot } from '../lib/decision';

function buildWsUrl(value) {
  const addr = value.trim();
  if (/^wss?:\/\//i.test(addr)) return addr;
  const local = addr === 'localhost' || /^[\d.]+$/.test(addr);
  return `${location.protocol === 'https:' ? 'wss' : 'ws'}://${addr}${local ? ':8080' : ''}/ws`;
}

const maxReconnectAttempts = 3;

export function useWebSocket({ language, onSnapshot, addLog, playSound, isSimulating }) {
  const [serverIP, setServerIP] = useState(() => localStorage.getItem('poker_server_ip') || `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
  const [endpoint, setEndpoint] = useState(() => ({ url: buildWsUrl(serverIP) }));
  const [providers, setProviders] = useState([]);
  const [connectionStatus, setConnectionStatus] = useState('DISCONNECTED');
  const [reconnectAttempt, setReconnectAttempt] = useState(0);
  const socketRef = useRef(null);

  useEffect(() => {
    if (isSimulating) return;
    let timer;
    let attempts = 0;
    let stopped = false;
    let last = {};
    function connect() {
      setReconnectAttempt(attempts);
      setConnectionStatus('CONNECTING');
      setProviders([]);
      let socket;
      try { socket = new WebSocket(endpoint.url); }
      catch (error) {
        setConnectionStatus('DISCONNECTED');
        addLog("Помилка підключення: {value}", 'error', "", null, {value: error.message});
        return;
      }
      socketRef.current = socket;
      socket.onopen = () => {
        attempts = 0;
        setReconnectAttempt(0);
        setConnectionStatus('CONNECTED');
        addLog('З’єднання з ігровим сервером встановлено.');
        playSound('stage');
      };
      socket.onmessage = event => {
        let data;
        try { data = JSON.parse(event.data); }
        catch { return; }
        if (!data || typeof data.stage !== 'string') return;
        if (data.providers) setProviders(data.providers);
        if (data.setup_error) addLog(data.setup_error, 'error');
        const player = data.players?.[data.active_player_index];
        const decision = decisionFromSnapshot(data, last);
        if (decision) addLog(decision.action, 'decision', decision.player, decision);
        if (data.last_action?.startsWith('===') && data.last_action !== last.last_action) addLog(data.last_action, 'stage');
        if (last.current_blinds && data.current_blinds && last.current_blinds !== data.current_blinds) {
          addLog("Блайнди зросли до {value}", 'stage', "", null, {value: data.current_blinds});
          playSound('stage');
        }
        if (data.stage === 'Showdown' && last.stage !== data.stage) playSound('winner');
        else if ((data.board?.length || 0) > (last.board?.length || 0)) playSound('card');
        else if (data.stage !== last.stage) playSound('stage');
        else if (data.total_pot > last.total_pot) playSound('chip');
        if (player?.time_left > 0 && player.time_left <= 3 && player.time_left !== last.players?.[data.active_player_index]?.time_left) playSound('warning');
        if (decision && !data.decision) {
          data.decision = { ...decision, street: data.stage, id: `legacy-${data.hands_played}-${data.stage}-${data.last_action}` };
        }
        last = data;
        onSnapshot(data);
      };
      socket.onerror = () => addLog('Помилка з’єднання з ігровим сервером.', 'error');
      socket.onclose = () => {
        if (stopped) return;
        setConnectionStatus('DISCONNECTED');
        if (attempts < maxReconnectAttempts) {
          attempts++;
          setReconnectAttempt(attempts);
          timer = setTimeout(connect, 1000 * 1.5 ** (attempts - 1));
        } else {
          setReconnectAttempt(0);
          addLog('З’єднання закрите. Повторне підключення доступне в налаштуваннях.', 'error');
        }
      };
    }
    timer = setTimeout(connect, 0);
    return () => {
      stopped = true;
      clearTimeout(timer);
      const socket = socketRef.current;
      if (socket) {
        socket.onopen = socket.onmessage = socket.onclose = socket.onerror = null;
        socket.close();
        socketRef.current = null;
      }
    };
  }, [endpoint, isSimulating, addLog, onSnapshot, playSound]);

  useEffect(() => {
    const socket = socketRef.current;
    if (!isSimulating && socket?.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify({ action: 'set_language', language }));
    }
  }, [language, connectionStatus, isSimulating]);

  function handleReconnect(event) {
    event.preventDefault();
    if (!serverIP.trim() || isSimulating) return;
    localStorage.setItem('poker_server_ip', serverIP.trim());
    setEndpoint({ url: buildWsUrl(serverIP) });
  }

  function sendAdminCommand(action, value = null) {
    const socket = socketRef.current;
    if (socket?.readyState !== WebSocket.OPEN) {
      addLog('Для керування турніром потрібне підключення до сервера.', 'error');
      return;
    }
    socket.send(JSON.stringify(value === null ? { action } : { action, setup: value }));
    addLog("Надіслано команду: {value}", 'system', "", null, {value: action});
    return true;
  }
  return { providers, serverUrl: endpoint.url, serverIP, setServerIP, connectionStatus, handleReconnect, sendAdminCommand,
    reconnectAttempt, maxReconnectAttempts, isAutoReconnecting: reconnectAttempt > 0 };
}
