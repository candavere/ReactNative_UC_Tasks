import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system';

export const GEMINI_MODEL = 'gemini-3.8-flash';
export const GEMINI_ENDPOINT =
  'https://generativelanguage.googleapis.com/v1beta/models/' +
  GEMINI_MODEL +
  ':streamGenerateContent?alt=sse';

const SYSTEM_TEXT =
  'Answer clearly and plainly. Keep replies short. When you recommend a place to visit, ' +
  'add a final line in the form CARD: Title | Category | Location | Budget. ' +
  'Do not use emoji or exclamation marks.';

const MAX_ATTEMPTS = 3;
const BASE_DELAY_MS = 500;
const RETRYABLE_CODES = ['rate_limit', 'server'];

export class GeminiError extends Error {
  constructor(message, code = 'api') {
    super(message);
    this.name = 'GeminiError';
    this.code = code;
  }
}

function errorFromResponse(status, raw) {
  if (status === 429) {
    return new GeminiError('The service is busy. Wait a moment and try again.', 'rate_limit');
  }
  if (status === 401 || status === 403) {
    return new GeminiError('The key was not accepted. Check it in chat settings.', 'auth');
  }
  if (status >= 500) {
    return new GeminiError('The service is unavailable. Try again shortly.', 'server');
  }
  if (status === 400) {
    return new GeminiError('The request was rejected. Check the key in chat settings.', 'bad_request');
  }
  return new GeminiError('The request failed. Check your connection and try again.', 'http');
}

// Buffers text across chunks and only emits a parsed event once the blank line
// that terminates an SSE event has arrived.
function createSseDecoder(onEvent) {
  let buffer = '';
  let dataLines = [];

  const flush = () => {
    if (dataLines.length === 0) {
      return;
    }
    const data = dataLines.join('\n').trim();
    dataLines = [];
    if (data === '' || data === '[DONE]') {
      return;
    }
    try {
      onEvent(JSON.parse(data));
    } catch (e) {
      // Ignore malformed events rather than dropping the whole stream.
    }
  };

  return function feed(chunk) {
    if (!chunk) {
      return;
    }
    buffer += chunk;
    for (;;) {
      const match = /\r?\n/.exec(buffer);
      if (!match) {
        break;
      }
      const line = buffer.slice(0, match.index).trim();
      buffer = buffer.slice(match.index + match[0].length);
      if (line === '') {
        flush();
      } else if (line.startsWith('data:')) {
        dataLines.push(line.slice(5).trim());
      }
    }
  };
}

export function toGeminiContents(messages) {
  return messages
    .filter((message) => message.role === 'user' || message.role === 'model')
    .map((message) => {
      const parts = [];
      if (typeof message.text === 'string' && message.text !== '') {
        parts.push({ text: message.text });
      }
      if (message.image && message.image.base64) {
        parts.push({
          inlineData: {
            mimeType: message.image.mimeType || 'image/jpeg',
            data: message.image.base64,
          },
        });
      }
      if (message.audio && message.audio.base64) {
        parts.push({
          inlineData: {
            mimeType: message.audio.mimeType || 'audio/m4a',
            data: message.audio.base64,
          },
        });
      }
      return {
        role: message.role === 'user' ? 'user' : 'model',
        parts: parts.length > 0 ? parts : [{ text: '' }],
      };
    });
}

export async function fileToBase64(uri) {
  if (!uri) {
    return null;
  }
  try {
    if (uri.startsWith('data:')) {
      const comma = uri.indexOf(',');
      const mimeType = uri.slice(5, uri.indexOf(';') > -1 ? uri.indexOf(';') : comma);
      return { base64: uri.slice(comma + 1), mimeType: mimeType || 'audio/m4a' };
    }
    const base64 = await FileSystem.readAsStringAsync(uri, {
      encoding: FileSystem.EncodingType.Base64,
    });
    const extension = (uri.split('.').pop() || '').split('?')[0].toLowerCase();
    const mimeTypes = {
      m4a: 'audio/m4a',
      mp3: 'audio/mpeg',
      wav: 'audio/wav',
      webm: 'audio/webm',
      mp4: 'audio/mp4',
      aac: 'audio/aac',
    };
    return { base64, mimeType: mimeTypes[extension] || 'audio/m4a' };
  } catch (e) {
    if (Platform.OS !== 'web' || typeof fetch !== 'function') {
      return null;
    }
    try {
      const blob = await (await fetch(uri)).blob();
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
      return {
        base64: String(dataUrl).split(',')[1] || '',
        mimeType: blob.type || 'audio/webm',
      };
    } catch (inner) {
      return null;
    }
  }
}

function abortError() {
  const error = new Error('Aborted');
  error.name = 'AbortError';
  return error;
}

function waitForRetry(delay, signal) {
  return new Promise((resolve, reject) => {
    if (!signal) {
      setTimeout(resolve, delay);
      return;
    }
    if (signal.aborted) {
      reject(abortError());
      return;
    }
    const onAbort = () => {
      clearTimeout(timer);
      reject(abortError());
    };
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, delay);
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

function runNativeRequest({ body, key, signal, feed, getFailure }) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', GEMINI_ENDPOINT, true);
    xhr.setRequestHeader('Content-Type', 'application/json');
    xhr.setRequestHeader('x-goog-api-key', key);
    let cursor = 0;
    let onAbort = null;

    const cleanup = () => {
      if (onAbort && signal) {
        signal.removeEventListener('abort', onAbort);
      }
    };
    const consume = () => {
      const text = xhr.responseText || '';
      if (text.length > cursor) {
        feed(text.slice(cursor));
        cursor = text.length;
      }
    };

    xhr.onprogress = () => {
      if (getFailure()) {
        return;
      }
      consume();
      if (getFailure()) {
        cleanup();
        reject(getFailure());
      }
    };
    xhr.onload = () => {
      cleanup();
      if (getFailure()) {
        reject(getFailure());
        return;
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        consume();
        if (getFailure()) {
          reject(getFailure());
          return;
        }
        feed('\n\n');
        if (getFailure()) {
          reject(getFailure());
          return;
        }
        resolve();
        return;
      }
      reject(errorFromResponse(xhr.status, xhr.responseText));
    };
    xhr.onerror = () => {
      cleanup();
      reject(new GeminiError('No connection. Check your network and try again.', 'network'));
    };
    xhr.ontimeout = () => {
      cleanup();
      reject(new GeminiError('The request timed out. Try again.', 'timeout'));
    };

    if (signal) {
      onAbort = () => {
        xhr.abort();
        cleanup();
        reject(abortError());
      };
      if (signal.aborted) {
        onAbort();
        return;
      }
      signal.addEventListener('abort', onAbort, { once: true });
    }
    xhr.send(JSON.stringify(body));
  });
}

export async function streamGemini({ key, messages, onToken, signal }) {
  const body = {
    contents: toGeminiContents(messages),
    systemInstruction: { parts: [{ text: SYSTEM_TEXT }] },
    generationConfig: { temperature: 0.7 },
  };

  if (Platform.OS === 'web') {
    throw new GeminiError(
      'Browser builds cannot call the Gemini API directly. The API does not allow browser origins. Use the app on a device or a dev proxy.',
      'cors',
    );
  }

  let lastError = null;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    let emitted = false;
    let failure = null;

    const handleEvent = (payload) => {
      if (!payload || typeof payload !== 'object') {
        return;
      }
      if (payload.error) {
        failure = new GeminiError('The request was rejected. Check the key in chat settings.', 'api');
        return;
      }
      const candidates = Array.isArray(payload.candidates) ? payload.candidates : [];
      let text = '';
      for (const candidate of candidates) {
        const parts = candidate && candidate.content && candidate.content.parts;
        if (Array.isArray(parts)) {
          for (const part of parts) {
            if (typeof part.text === 'string') {
              text += part.text;
            }
          }
        }
      }
      if (text !== '') {
        emitted = true;
        onToken(text);
      }
    };

    const feed = createSseDecoder(handleEvent);

    try {
      await runNativeRequest({
        body,
        key,
        signal,
        feed,
        getFailure: () => failure,
      });
      return;
    } catch (error) {
      lastError = error;
      const retryable = RETRYABLE_CODES.indexOf(error && error.code) !== -1 && !emitted;
      if (!retryable || attempt === MAX_ATTEMPTS) {
        throw error;
      }
      await waitForRetry(BASE_DELAY_MS * Math.pow(2, attempt - 1), signal);
    }
  }
  throw lastError;
}
