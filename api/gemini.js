import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system';

export const GEMINI_MODEL = 'gemini-4-hydrogen';
export const GEMINI_ENDPOINT =
  'https://generativelanguage.googleapis.com/v1beta/models/' +
  GEMINI_MODEL +
  ':streamGenerateContent';

const SYSTEM_TEXT =
  'Answer clearly and plainly. Keep replies short. When you recommend a place to visit, ' +
  'add a final line in the form CARD: Title | Category | Location | Budget. ' +
  'Do not use emoji or exclamation marks.';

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

function createSseDecoder(onEvent) {
  let buffer = '';
  return function feed(chunk) {
    if (!chunk) {
      return;
    }
    buffer += chunk;
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() || '';
    for (const line of lines) {
      const trimmed = line.trim();
      if (trimmed === '' || trimmed.startsWith(':')) {
        continue;
      }
      if (!trimmed.startsWith('data:')) {
        continue;
      }
      const data = trimmed.slice(5).trim();
      if (data === '' || data === '[DONE]') {
        continue;
      }
      try {
        onEvent(JSON.parse(data));
      } catch (e) {
        continue;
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

export async function streamGemini({ key, messages, onToken, signal }) {
  const body = {
    contents: toGeminiContents(messages),
    systemInstruction: { parts: [{ text: SYSTEM_TEXT }] },
    generationConfig: { temperature: 0.7 },
  };
  const headers = {
    'Content-Type': 'application/json',
    'x-goog-api-key': key,
  };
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
      onToken(text);
    }
  };

  const feed = createSseDecoder(handleEvent);

  if (Platform.OS === 'web') {
    const response = await fetch(GEMINI_ENDPOINT, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal,
    });
    if (!response.ok) {
      throw errorFromResponse(response.status, await response.text());
    }
    if (failure) {
      throw failure;
    }
    const reader = response.body && response.body.getReader
      ? response.body.getReader()
      : null;
    if (!reader) {
      feed(await response.text());
      if (failure) {
        throw failure;
      }
      return;
    }
    const decoder = new TextDecoder();
    for (;;) {
      const result = await reader.read();
      if (result.done) {
        break;
      }
      feed(decoder.decode(result.value, { stream: true }));
      if (failure) {
        throw failure;
      }
    }
    feed(decoder.decode());
    if (failure) {
      throw failure;
    }
    return;
  }

  await new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', GEMINI_ENDPOINT, true);
    xhr.setRequestHeader('Content-Type', 'application/json');
    xhr.setRequestHeader('x-goog-api-key', key);
    let cursor = 0;
    const consume = () => {
      const text = xhr.responseText || '';
      if (text.length > cursor) {
        feed(text.slice(cursor));
        cursor = text.length;
      }
    };
    xhr.onprogress = () => {
      if (failure) {
        return;
      }
      consume();
    };
    xhr.onload = () => {
      if (failure) {
        reject(failure);
        return;
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        consume();
        resolve();
        return;
      }
      reject(errorFromResponse(xhr.status, xhr.responseText));
    };
    xhr.onerror = () => {
      reject(new GeminiError('No connection. Check your network and try again.', 'network'));
    };
    xhr.ontimeout = () => {
      reject(new GeminiError('The request timed out. Try again.', 'timeout'));
    };
    if (signal) {
      signal.addEventListener('abort', () => xhr.abort(), { once: true });
    }
    xhr.send(JSON.stringify(body));
  });
}
