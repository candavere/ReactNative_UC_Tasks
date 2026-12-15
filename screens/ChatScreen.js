import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { BlurView } from 'expo-blur';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import { Ionicons } from '@expo/vector-icons';
import { GiftedChat, InputToolbar } from 'react-native-gifted-chat';
import { useIsFocused } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import ChatBackground from '../components/ChatBackground';
import ChatBubble from '../components/ChatBubble';
import ThinkingIndicator from '../components/ThinkingIndicator';
import Waveform from '../components/Waveform';
import Chip from '../components/Chip';
import FormBanner from '../components/FormBanner';
import { TextLink } from '../components/PrimaryButton';
import { readGeminiKey } from '../api/secureKey';
import {
  createThread,
  getThread,
  loadState,
  nextMessageId,
  saveMessages,
} from '../api/chatStore';
import { fileToBase64, streamGemini } from '../api/gemini';
import { colors, radii, spacing, touchTarget, typography } from '../theme';

const USER = { _id: 'me', name: 'You' };
const BOT = { _id: 'gemini', name: 'Gemini' };
const QUICK_REPLIES = [
  'Suggest a place to visit',
  'Plan a short trip',
  'Summarize this chat',
];

export default function ChatScreen({ navigation }) {
  const isFocused = useIsFocused();
  const insets = useSafeAreaInsets();
  const listRef = useRef(null);
  const atBottomRef = useRef(true);
  const offsetYRef = useRef(0);
  const imageHeightsRef = useRef(new Map());
  const messagesRef = useRef([]);
  const restoredRef = useRef(false);
  const pendingRestoreRef = useRef(-1);
  const abortRef = useRef(null);
  const firstTokenRef = useRef(false);
  const recorder = useAudioRecorder({
    ...RecordingPresets.HIGH_QUALITY,
    isMeteringEnabled: true,
    directory: 'document',
  });
  const recorderState = useAudioRecorderState(recorder, 120);

  const [hasKey, setHasKey] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);
  const [threadId, setThreadId] = useState(null);
  const [messages, setMessagesState] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [sending, setSending] = useState(false);
  const [errorText, setErrorText] = useState('');
  const [attachment, setAttachment] = useState(null);
  const [atBottom, setAtBottom] = useState(true);
  const [levels, setLevels] = useState([]);
  const [recording, setRecording] = useState(false);

  const applyMessages = useCallback((next) => {
    messagesRef.current = next;
    setMessagesState(next);
  }, []);

  useEffect(() => {
    if (!isFocused) {
      return undefined;
    }
    let active = true;
    async function init() {
      setLoading(true);
      setLoadError(false);
      try {
        const key = await readGeminiKey();
        const state = await loadState();
        let thread = state.activeId ? getThread(state, state.activeId) : null;
        if (!thread) {
          thread = await createThread();
        }
        if (!active) {
          return;
        }
        const loaded = Array.isArray(thread.messages) ? thread.messages : [];
        setHasKey(Boolean(key));
        setThreadId(thread.id);
        applyMessages(loaded);
        pendingRestoreRef.current = loaded.reduce(
          (found, message, index) => (message.role === 'user' ? index : found),
          -1,
        );
        restoredRef.current = false;
        setLoading(false);
      } catch (e) {
        if (active) {
          setLoadError(true);
          setLoading(false);
        }
      }
    }
    init();
    return () => {
      active = false;
    };
  }, [isFocused, reloadToken, applyMessages]);

  useEffect(() => {
    if (!recording || typeof recorderState.metering !== 'number') {
      return;
    }
    const level = Math.max(0, Math.min(1, (recorderState.metering + 60) / 60));
    setLevels((previous) => [...previous.slice(-23), level]);
  }, [recording, recorderState.metering]);

  useEffect(() => {
    return () => {
      if (abortRef.current) {
        abortRef.current.abort();
      }
    };
  }, []);

  const handleLayout = useCallback(() => {
    if (restoredRef.current || !listRef.current) {
      return;
    }
    restoredRef.current = true;
    const index = pendingRestoreRef.current;
    try {
      if (index >= 0) {
        listRef.current.scrollToIndex({
          index,
          viewPosition: 0.4,
          animated: false,
        });
      } else {
        listRef.current.scrollToEnd({ animated: false });
      }
    } catch (e) {
      try {
        listRef.current.scrollToEnd({ animated: false });
      } catch (inner) {
        return;
      }
    }
  }, []);

  const handleScroll = useCallback((event) => {
    const native = event && event.nativeEvent ? event.nativeEvent : event;
    const { contentOffset, contentSize, layoutMeasurement } = native;
    offsetYRef.current = contentOffset.y;
    const distance =
      contentSize.height - layoutMeasurement.height - contentOffset.y;
    const bottom = distance <= 60;
    if (bottom !== atBottomRef.current) {
      atBottomRef.current = bottom;
      setAtBottom(bottom);
    }
  }, []);

  const chatMessages = React.useMemo(
    () =>
      messages.map((message) => ({
        _id: message._id,
        text: message.text || '',
        createdAt: new Date(message.createdAt || Date.now()),
        user: message.role === 'user' ? USER : BOT,
        role: message.role,
        image: message.image
          ? {
              uri: message.image.uri,
              base64: message.image.base64,
              mimeType: message.image.mimeType,
              onLayout: (event) => {
                const height = event.nativeEvent.layout.height;
                const previous = imageHeightsRef.current.get(message._id) || 0;
                const delta = height - previous;
                imageHeightsRef.current.set(message._id, height);
                if (delta !== 0 && !atBottomRef.current && listRef.current) {
                  try {
                    listRef.current.scrollToOffset({
                      offset: Math.max(0, offsetYRef.current + delta),
                      animated: false,
                    });
                  } catch (e) {
                    return;
                  }
                }
              },
            }
          : undefined,
        audio: message.audio ? { uri: message.audio.uri } : undefined,
      })),
    [messages],
  );

  const renderBubble = useCallback((props) => <ChatBubble {...props} />, []);

  async function performSend(textValue, media) {
    if (sending) {
      return;
    }
    const text = (textValue || '').trim();
    if (text === '' && !media) {
      return;
    }
    setErrorText('');
    if (!hasKey) {
      setErrorText('Add a key in chat settings to send messages.');
      return;
    }
    const userMessage = {
      _id: nextMessageId(),
      role: 'user',
      text,
      createdAt: new Date().toISOString(),
      image: media && media.image ? media.image : null,
      audio: media && media.audio ? media.audio : null,
    };
    const nextMessages = [...messagesRef.current, userMessage];
    applyMessages(nextMessages);
    setAttachment(null);
    try {
      await saveMessages(threadId, nextMessages);
    } catch (e) {
      setErrorText('The conversation could not be saved. Try again.');
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});

    const userIndex = nextMessages.length - 1;
    atBottomRef.current = false;
    setAtBottom(false);
    requestAnimationFrame(() => {
      try {
        listRef.current?.scrollToIndex({
          index: userIndex,
          viewPosition: 0,
          animated: true,
        });
      } catch (e) {
        return;
      }
    });

    setSending(true);
    setThinking(true);
    firstTokenRef.current = false;
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const key = await readGeminiKey();
      if (!key) {
        setHasKey(false);
        setErrorText('Add a key in chat settings to send messages.');
        setThinking(false);
        setSending(false);
        return;
      }
      await streamGemini({
        key,
        messages: nextMessages,
        signal: controller.signal,
        onToken: (chunk) => {
          if (!firstTokenRef.current) {
            firstTokenRef.current = true;
            setThinking(false);
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
          }
          const current = messagesRef.current;
          const last = current[current.length - 1];
          let updated;
          if (last && last.role === 'model') {
            updated = [
              ...current.slice(0, -1),
              { ...last, text: (last.text || '') + chunk },
            ];
          } else {
            updated = [
              ...current,
              {
                _id: nextMessageId(),
                role: 'model',
                text: chunk,
                createdAt: new Date().toISOString(),
              },
            ];
          }
          applyMessages(updated);
          if (atBottomRef.current && listRef.current) {
            requestAnimationFrame(() => {
              try {
                listRef.current?.scrollToEnd({ animated: false });
              } catch (e) {
                return;
              }
            });
          }
        },
      });
      setThinking(false);
      setSending(false);
      abortRef.current = null;
      try {
        await saveMessages(threadId, messagesRef.current);
      } catch (e) {
        setErrorText('The conversation could not be saved. Try again.');
      }
    } catch (e) {
      abortRef.current = null;
      setThinking(false);
      setSending(false);
      if (e && e.name === 'AbortError') {
        return;
      }
      const current = messagesRef.current;
      const last = current[current.length - 1];
      if (last && last.role === 'model' && (last.text || '') === '') {
        applyMessages(current.slice(0, -1));
      } else {
        try {
          await saveMessages(threadId, messagesRef.current);
        } catch (inner) {
          return;
        }
      }
      setErrorText(
        e && e.message
          ? e.message
          : 'The request failed. Check your connection and try again.',
      );
    }
  }

  function handleSend(newMessages) {
    const first = newMessages && newMessages[0];
    const media = attachment ? { image: attachment } : null;
    performSend(first ? first.text : '', media);
  }

  async function pickImage(fromCamera) {
    try {
      const permission = fromCamera
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setErrorText('Photo permission is needed to attach an image.');
        return;
      }
      const result = fromCamera
        ? await ImagePicker.launchCameraAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            base64: true,
            quality: 0.8,
          })
        : await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            base64: true,
            quality: 0.8,
          });
      if (result.canceled || !result.assets || !result.assets[0]) {
        return;
      }
      const asset = result.assets[0];
      setAttachment({
        uri: asset.uri,
        base64: asset.base64 || '',
        mimeType: asset.mimeType || 'image/jpeg',
      });
      setErrorText('');
    } catch (e) {
      setErrorText('The image could not be selected. Try again.');
    }
  }

  async function startRecording() {
    if (sending || recording) {
      return;
    }
    try {
      const permission = await requestRecordingPermissionsAsync();
      if (!permission.granted) {
        setErrorText('Microphone permission is needed for voice input.');
        return;
      }
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      setLevels([]);
      setRecording(true);
      setErrorText('');
    } catch (e) {
      setErrorText('Voice recording is not available on this device.');
    }
  }

  async function stopRecording() {
    if (!recorder.isRecording) {
      return;
    }
    setRecording(false);
    setLevels([]);
    try {
      await recorder.stop();
      const uri = recorder.uri;
      const encoded = await fileToBase64(uri);
      if (!encoded || encoded.base64 === '') {
        setErrorText('The recording could not be read. Try again.');
        return;
      }
      performSend('', {
        audio: { uri, base64: encoded.base64, mimeType: encoded.mimeType },
      });
    } catch (e) {
      setErrorText('The recording could not be sent. Try again.');
    }
  }

  function renderActions() {
    if (attachment) {
      const thumbUri =
        attachment.uri ||
        'data:' + (attachment.mimeType || 'image/jpeg') + ';base64,' + attachment.base64;
      return (
        <View style={styles.attachmentWrap}>
          <Image source={{ uri: thumbUri }} style={styles.attachmentThumb} />
          <Pressable
            onPress={() => setAttachment(null)}
            accessibilityRole="button"
            accessibilityLabel="Remove attached photo"
            hitSlop={8}
            style={styles.attachmentRemove}
          >
            <Ionicons name="close-circle" size={18} color={colors.text} />
          </Pressable>
        </View>
      );
    }

    const mediaDisabled = sending || recording;
    const micDisabled = sending;

    return (
      <View style={styles.actions}>
        <Pressable
          onPress={() => pickImage(false)}
          disabled={mediaDisabled}
          accessibilityRole="button"
          accessibilityLabel="Attach a photo from the library"
          accessibilityState={{ disabled: mediaDisabled }}
          style={({ pressed }) => [
            styles.actionButton,
            pressed && !mediaDisabled && styles.actionPressed,
          ]}
        >
          <Ionicons
            name="image-outline"
            size={22}
            color={mediaDisabled ? colors.textMuted : colors.primary}
          />
        </Pressable>
        <Pressable
          onPress={() => pickImage(true)}
          disabled={mediaDisabled}
          accessibilityRole="button"
          accessibilityLabel="Take a photo"
          accessibilityState={{ disabled: mediaDisabled }}
          style={({ pressed }) => [
            styles.actionButton,
            pressed && !mediaDisabled && styles.actionPressed,
          ]}
        >
          <Ionicons
            name="camera-outline"
            size={22}
            color={mediaDisabled ? colors.textMuted : colors.primary}
          />
        </Pressable>
        <Pressable
          onPressIn={startRecording}
          onPressOut={stopRecording}
          disabled={micDisabled}
          accessibilityRole="button"
          accessibilityLabel="Hold to record a voice message"
          accessibilityState={{ disabled: micDisabled }}
          style={({ pressed }) => [
            styles.actionButton,
            pressed && !micDisabled && styles.actionPressed,
          ]}
        >
          <Ionicons
            name="mic-outline"
            size={22}
            color={
              micDisabled
                ? colors.textMuted
                : recording
                  ? colors.error
                  : colors.primary
            }
          />
        </Pressable>
      </View>
    );
  }

  function renderSend(props) {
    const trimmed = (props.text || '').trim();
    const canSend = !sending && (trimmed.length > 0 || Boolean(attachment));
    return (
      <Pressable
        onPress={() => {
          if (canSend && props.onSend) {
            props.onSend([{ text: trimmed }], true);
          }
        }}
        disabled={!canSend}
        accessibilityRole="button"
        accessibilityLabel="Send message"
        accessibilityState={{ disabled: !canSend }}
        style={styles.sendTarget}
      >
        <View
          style={[
            styles.sendCircle,
            canSend ? styles.sendCircleActive : styles.sendCircleDisabled,
          ]}
        >
          <Ionicons name="arrow-up" size={20} color={colors.textOnPrimary} />
        </View>
      </Pressable>
    );
  }

  function renderInputToolbar(props) {
    return (
      <InputToolbar
        {...props}
        containerStyle={styles.toolbarContainer}
        primaryStyle={styles.composerSurface}
      />
    );
  }

  function renderFooter() {
    return (
      <View>
        {!hasKey ? (
          <View style={styles.keyNotice}>
            <Text style={styles.keyText}>No key saved. Add one to send messages.</Text>
            <TextLink
              title="Open chat settings"
              onPress={() => navigation.navigate('ChatSettings')}
            />
          </View>
        ) : null}
        {errorText !== '' ? <FormBanner message={errorText} /> : null}
        {recording ? (
          <View style={styles.recordingRow}>
            <Waveform levels={levels} />
            <Text style={styles.recordingText}>Recording</Text>
          </View>
        ) : null}
        <View style={styles.quickRow}>
          {QUICK_REPLIES.map((label) => (
            <Chip
              key={label}
              label={label}
              selected={false}
              onPress={() => performSend(label, null)}
            />
          ))}
        </View>
      </View>
    );
  }

  async function startNewChat() {
    try {
      const thread = await createThread();
      setThreadId(thread.id);
      applyMessages([]);
      imageHeightsRef.current.clear();
      restoredRef.current = true;
      pendingRestoreRef.current = -1;
      setErrorText('');
      atBottomRef.current = true;
      setAtBottom(true);
    } catch (e) {
      setErrorText('A new chat could not be started. Try again.');
    }
  }

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (loadError) {
    return (
      <View style={styles.centered}>
        <Ionicons name="cloud-offline" size={40} color={colors.textMuted} />
        <Text style={styles.errorText}>Chat could not be read. Try again.</Text>
        <Pressable
          style={styles.retry}
          onPress={() => setReloadToken((value) => value + 1)}
          accessibilityRole="button"
          accessibilityLabel="Retry loading chat"
        >
          <Text style={styles.retryText}>Retry</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.safe}>
      <ChatBackground />
      <View style={styles.listArea}>
        <GiftedChat
          messages={chatMessages}
          onSend={handleSend}
          user={USER}
          isInverted={false}
          isAlignedTop="auto"
          messagesContainerRef={listRef}
          disableKeyboardProvider
          renderBubble={renderBubble}
          isTyping={thinking}
          colorScheme="light"
          renderTypingIndicator={() => (thinking ? <ThinkingIndicator /> : null)}
          renderActions={renderActions}
          renderSend={renderSend}
          renderInputToolbar={renderInputToolbar}
          renderChatFooter={renderFooter}
          renderChatEmpty={() => (
            <View style={styles.empty}>
              <Ionicons
                name="chatbubbles-outline"
                size={40}
                color={colors.textMuted}
              />
              <Text style={styles.emptyText}>No messages yet. Ask about a place to visit.</Text>
            </View>
          )}
          listProps={{
            onScroll: handleScroll,
            onLayout: handleLayout,
            contentContainerStyle: {
              backgroundColor: 'transparent',
              paddingHorizontal: spacing.sm,
              paddingTop: 72,
              paddingBottom: spacing.md,
            },
          }}
          minInputToolbarHeight={62}
          textInputProps={{
            placeholder: 'Message',
            placeholderTextColor: colors.placeholder,
            style: styles.composerInput,
          }}
        />
      </View>

      {!atBottom ? (
        <Pressable
          style={[styles.jump, { bottom: 76 + insets.bottom }]}
          onPress={() => {
            atBottomRef.current = true;
            setAtBottom(true);
            try {
              listRef.current?.scrollToEnd({ animated: true });
            } catch (e) {
              return;
            }
          }}
          accessibilityRole="button"
          accessibilityLabel="Jump to latest message"
        >
          <Ionicons name="arrow-down" size={20} color={colors.textOnPrimary} />
        </Pressable>
      ) : null}

      <BlurView
        intensity={70}
        tint="light"
        style={[styles.header, { paddingTop: insets.top + spacing.sm }]}
        pointerEvents="box-none"
      >
        <View style={styles.headerRow}>
          <Text style={styles.headerTitle}>Chat</Text>
          <View style={styles.headerButtons}>
            <Pressable
              onPress={() => navigation.navigate('Sessions')}
              accessibilityRole="button"
              accessibilityLabel="Open conversations"
              hitSlop={6}
            >
              <Ionicons name="list-outline" size={22} color={colors.text} />
            </Pressable>
            <Pressable
              onPress={startNewChat}
              accessibilityRole="button"
              accessibilityLabel="Start a new chat"
              hitSlop={6}
            >
              <Ionicons name="add" size={24} color={colors.text} />
            </Pressable>
            <Pressable
              onPress={() => navigation.navigate('ChatSettings')}
              accessibilityRole="button"
              accessibilityLabel="Open chat settings"
              hitSlop={6}
            >
              <Ionicons name="settings-outline" size={22} color={colors.text} />
            </Pressable>
          </View>
        </View>
      </BlurView>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  listArea: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
    backgroundColor: colors.background,
  },
  errorText: {
    ...typography.body,
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: spacing.md,
    marginBottom: spacing.lg,
  },
  retry: {
    minHeight: touchTarget,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    backgroundColor: colors.primary,
    borderRadius: radii.md,
  },
  retryText: {
    ...typography.body,
    color: colors.textOnPrimary,
    fontWeight: '600',
  },
  header: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: touchTarget - 8,
  },
  headerTitle: {
    ...typography.titleCompact,
    color: colors.text,
  },
  headerButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  jump: {
    position: 'absolute',
    right: spacing.md,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 9,
  },
  toolbarContainer: {
    backgroundColor: colors.card,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs + 2,
  },
  composerSurface: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radii.lg,
    minHeight: touchTarget,
    paddingHorizontal: spacing.xs,
  },
  composerInput: {
    ...typography.body,
    color: colors.text,
    paddingTop: 9,
    paddingBottom: 9,
    paddingHorizontal: spacing.xs,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  actionButton: {
    width: touchTarget,
    height: touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
  },
  actionPressed: {
    backgroundColor: colors.accentSoft,
  },
  attachmentWrap: {
    width: touchTarget,
    height: touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  attachmentThumb: {
    width: 36,
    height: 36,
    borderRadius: radii.sm,
    backgroundColor: colors.accentSoft,
  },
  attachmentRemove: {
    position: 'absolute',
    top: 2,
    right: 2,
    backgroundColor: colors.card,
    borderRadius: 9,
  },
  sendTarget: {
    width: touchTarget,
    height: touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendCircleActive: {
    backgroundColor: colors.primary,
  },
  sendCircleDisabled: {
    backgroundColor: colors.primaryDisabled,
  },
  keyNotice: {
    marginHorizontal: spacing.md,
    marginTop: spacing.sm,
    padding: spacing.sm,
    borderRadius: radii.sm,
    backgroundColor: colors.accentSoft,
  },
  keyText: {
    ...typography.caption,
    color: colors.text,
    marginBottom: spacing.xs,
  },
  recordingRow: {
    paddingVertical: spacing.xs,
  },
  recordingText: {
    ...typography.caption,
    color: colors.textMuted,
    textAlign: 'center',
  },
  quickRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
  },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.xl,
    // GiftedChat wraps renderChatEmpty in scaleY(-1) when isInverted is false.
    transform: [{ scaleY: -1 }],
  },
  emptyText: {
    ...typography.body,
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: spacing.md,
  },
});
