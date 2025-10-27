'use client';

const DB_NAME = 'agent-group-secure-store';
const STORE_NAME = 'crypto-keys';
const MASTER_KEY_ID = 'master-key-v1';

const enc = new TextEncoder();
const dec = new TextDecoder();

const isCryptoAvailable = () =>
  typeof window !== 'undefined' &&
  typeof window.crypto !== 'undefined' &&
  typeof window.crypto.subtle !== 'undefined' &&
  typeof window.indexedDB !== 'undefined';

const bufferToBase64 = (buffer: ArrayBuffer): string => {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return window.btoa(binary);
};

const base64ToBuffer = (base64: string): ArrayBuffer => {
  const binary = window.atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
};

const openDatabase = (): Promise<IDBDatabase> => {
  return new Promise((resolve, reject) => {
    const request = window.indexedDB.open(DB_NAME, 1);

    request.onerror = () => {
      reject(new Error('Failed to open secure storage database'));
    };

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };

    request.onsuccess = () => {
      resolve(request.result);
    };
  });
};

const getStoredMasterKey = async (db: IDBDatabase): Promise<CryptoKey | null> => {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const request = store.get(MASTER_KEY_ID);

    request.onerror = () => {
      reject(new Error('Failed to read master key from secure storage'));
    };

    request.onsuccess = () => {
      resolve((request.result as CryptoKey | undefined) ?? null);
    };
  });
};

const persistMasterKey = async (db: IDBDatabase, key: CryptoKey): Promise<void> => {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const request = store.put(key, MASTER_KEY_ID);

    request.onerror = () => {
      reject(new Error('Failed to persist master key in secure storage'));
    };

    request.onsuccess = () => {
      resolve();
    };
  });
};

const createMasterKey = async (): Promise<CryptoKey> => {
  return window.crypto.subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
};

const getMasterKey = async (): Promise<CryptoKey> => {
  if (!isCryptoAvailable()) {
    throw new Error('Secure storage is not available in this environment');
  }

  const db = await openDatabase();
  let key = await getStoredMasterKey(db);

  if (!key) {
    key = await createMasterKey();
    await persistMasterKey(db, key);
  }

  return key;
};

export interface SecurePayload {
  iv: string;
  ciphertext: string;
}

export const serializePayload = ({ iv, ciphertext }: SecurePayload): string => {
  return `${iv}:${ciphertext}`;
};

export const parsePayload = (value: string): SecurePayload => {
  const [iv, ciphertext] = value.split(':');
  if (!iv || !ciphertext) {
    throw new Error('Invalid secure payload format');
  }
  return { iv, ciphertext };
};

export const encryptSecret = async (secret: string): Promise<string> => {
  if (!secret) {
    throw new Error('Cannot encrypt empty secret');
  }

  const masterKey = await getMasterKey();
  const ivBytes = window.crypto.getRandomValues(new Uint8Array(12));
  const data = enc.encode(secret);

  const ciphertextBuffer = await window.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: ivBytes },
    masterKey,
    data
  );

  return serializePayload({
    iv: bufferToBase64(ivBytes.buffer),
    ciphertext: bufferToBase64(ciphertextBuffer),
  });
};

export const decryptSecret = async (payload: string | null | undefined): Promise<string | null> => {
  if (!payload) {
    return null;
  }

  const masterKey = await getMasterKey();
  const { iv, ciphertext } = parsePayload(payload);
  const ivBuffer = base64ToBuffer(iv);
  const ciphertextBuffer = base64ToBuffer(ciphertext);

  const decrypted = await window.crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: new Uint8Array(ivBuffer) },
    masterKey,
    ciphertextBuffer
  );

  return dec.decode(decrypted);
};

export const clearSecureStorage = async (): Promise<void> => {
  if (!isCryptoAvailable()) {
    return;
  }

  const db = await openDatabase();

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const request = store.delete(MASTER_KEY_ID);

    request.onerror = () => reject(new Error('Failed to clear secure storage'));
    request.onsuccess = () => resolve();
  });
};

