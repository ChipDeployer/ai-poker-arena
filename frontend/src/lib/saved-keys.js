// IndexedDB can persist a non-exportable Web Crypto key by structured clone.
// A record belongs to one game server, provider and upstream API address.
async function access(scope, mode, operation) {
  const db = await new Promise((resolve, reject) => {
    const open = indexedDB.open('poker-credentials', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('keys');
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('keys', mode);
      const request = operation(tx.objectStore('keys'), scope);
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export function hasSavedKey(scope) {
  return access(scope, 'readonly', (store, id) => store.count(id)).then(Boolean);
}

export function forgetKey(scope) {
  return access(scope, 'readwrite', (store, id) => store.delete(id));
}

export async function saveKey(scope, secret) {
  const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(secret));
  await access(scope, 'readwrite', (store, id) => store.put({ key, iv, ciphertext }, id));
}

export async function readKey(scope) {
  const record = await access(scope, 'readonly', (store, id) => store.get(id));
  if (!record) return '';
  const bytes = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: record.iv }, record.key, record.ciphertext);
  return new TextDecoder().decode(bytes);
}
