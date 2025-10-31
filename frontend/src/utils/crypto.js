// Client-side encryption utilities using Web Crypto API

/**
 * Generate a random AES-256-GCM encryption key
 * @returns {Promise<CryptoKey>}
 */
export async function generateKey() {
  return await window.crypto.subtle.generateKey(
    {
      name: 'AES-GCM',
      length: 256,
    },
    true,
    ['encrypt', 'decrypt']
  );
}

/**
 * Export a CryptoKey to a base64 string for sharing
 * @param {CryptoKey} key
 * @returns {Promise<string>}
 */
export async function exportKey(key) {
  const exported = await window.crypto.subtle.exportKey('raw', key);
  const exportedKeyBuffer = new Uint8Array(exported);
  const keyString = btoa(String.fromCharCode.apply(null, exportedKeyBuffer));
  return keyString;
}

/**
 * Import a key from a base64 string
 * @param {string} keyString
 * @returns {Promise<CryptoKey>}
 */
export async function importKey(keyString) {
  const keyBuffer = Uint8Array.from(atob(keyString), c => c.charCodeAt(0));
  return await window.crypto.subtle.importKey(
    'raw',
    keyBuffer,
    {
      name: 'AES-GCM',
      length: 256,
    },
    true,
    ['encrypt', 'decrypt']
  );
}

/**
 * Encrypt a file using AES-256-GCM
 * @param {File} file
 * @param {CryptoKey} key
 * @returns {Promise<{encryptedData: Blob, iv: string}>}
 */
export async function encryptFile(file, key) {
  // Read file as array buffer
  const fileBuffer = await file.arrayBuffer();
  
  // Generate random IV (Initialization Vector)
  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  
  // Encrypt the file
  const encryptedBuffer = await window.crypto.subtle.encrypt(
    {
      name: 'AES-GCM',
      iv: iv,
    },
    key,
    fileBuffer
  );
  
  // Combine IV and encrypted data for storage
  const combinedBuffer = new Uint8Array(iv.length + encryptedBuffer.byteLength);
  combinedBuffer.set(iv, 0);
  combinedBuffer.set(new Uint8Array(encryptedBuffer), iv.length);
  
  // Convert to Blob
  const encryptedBlob = new Blob([combinedBuffer]);
  
  // Export IV as base64 for reference
  const ivString = btoa(String.fromCharCode.apply(null, iv));
  
  return {
    encryptedData: encryptedBlob,
    iv: ivString,
  };
}

/**
 * Decrypt a file using AES-256-GCM
 * @param {Blob} encryptedBlob
 * @param {CryptoKey} key
 * @returns {Promise<Blob>}
 */
export async function decryptFile(encryptedBlob, key) {
  // Read encrypted blob as array buffer
  const combinedBuffer = await encryptedBlob.arrayBuffer();
  const combinedArray = new Uint8Array(combinedBuffer);
  
  // Extract IV (first 12 bytes)
  const iv = combinedArray.slice(0, 12);
  
  // Extract encrypted data (rest of the bytes)
  const encryptedData = combinedArray.slice(12);
  
  // Decrypt the data
  const decryptedBuffer = await window.crypto.subtle.decrypt(
    {
      name: 'AES-GCM',
      iv: iv,
    },
    key,
    encryptedData
  );
  
  // Convert to Blob
  return new Blob([decryptedBuffer]);
}

/**
 * Download a file to user's device
 * @param {Blob} blob
 * @param {string} filename
 */
export function downloadFile(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Format file size for display
 * @param {number} bytes
 * @returns {string}
 */
export function formatFileSize(bytes) {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
}