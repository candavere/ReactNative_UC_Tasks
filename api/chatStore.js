import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEY = 'chatThreadsV1';

function makeId() {
  return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 9);
}

function emptyState() {
  return { activeId: null, threads: [] };
}

function normalize(parsed) {
  if (!parsed || !Array.isArray(parsed.threads)) {
    return emptyState();
  }
  const threads = parsed.threads
    .filter((thread) => thread && typeof thread.id === 'string')
    .map((thread) => ({
      id: thread.id,
      title: typeof thread.title === 'string' ? thread.title : 'New conversation',
      createdAt: thread.createdAt || new Date().toISOString(),
      updatedAt: thread.updatedAt || thread.createdAt || new Date().toISOString(),
      messages: Array.isArray(thread.messages) ? thread.messages : [],
    }));
  const activeId = threads.some((thread) => thread.id === parsed.activeId)
    ? parsed.activeId
    : threads.length > 0
      ? threads[0].id
      : null;
  return { activeId, threads };
}

export async function loadState() {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return emptyState();
    }
    return normalize(JSON.parse(raw));
  } catch (e) {
    return emptyState();
  }
}

async function persist(state) {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) {
    return;
  }
}

export function listThreads(state) {
  return [...state.threads].sort((a, b) => {
    const left = new Date(b.updatedAt || 0).getTime();
    const right = new Date(a.updatedAt || 0).getTime();
    return left - right;
  });
}

export function getThread(state, id) {
  return state.threads.find((thread) => thread.id === id) || null;
}

export async function createThread() {
  const state = await loadState();
  const now = new Date().toISOString();
  const thread = {
    id: makeId(),
    title: 'New conversation',
    createdAt: now,
    updatedAt: now,
    messages: [],
  };
  const next = {
    activeId: thread.id,
    threads: [thread, ...state.threads],
  };
  await persist(next);
  return thread;
}

export async function setActiveThread(id) {
  const state = await loadState();
  if (!getThread(state, id)) {
    return state;
  }
  const next = { ...state, activeId: id };
  await persist(next);
  return next;
}

export async function deleteThread(id) {
  const state = await loadState();
  const threads = state.threads.filter((thread) => thread.id !== id);
  const activeId =
    state.activeId === id
      ? threads.length > 0
        ? threads[0].id
        : null
      : state.activeId;
  const next = { activeId, threads };
  await persist(next);
  return next;
}

export async function saveMessages(threadId, messages) {
  const state = await loadState();
  const thread = getThread(state, threadId);
  if (!thread) {
    return state;
  }
  const firstUser = messages.find((message) => message.role === 'user');
  const title = firstUser && firstUser.text
    ? firstUser.text.trim().slice(0, 44)
    : 'New conversation';
  const updated = {
    ...thread,
    messages,
    title,
    updatedAt: new Date().toISOString(),
  };
  const next = {
    ...state,
    threads: state.threads.map((item) => (item.id === threadId ? updated : item)),
  };
  await persist(next);
  return next;
}

export function nextMessageId() {
  return makeId();
}
