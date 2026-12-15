import React from 'react';
import {
  Image,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, { FadeInDown, LinearTransition } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import ExperienceCard from './ExperienceCard';
import { colors, radii, spacing, typography } from '../theme';

function cardLinesFrom(text) {
  const cards = [];
  const kept = [];
  for (const line of (text || '').split('\n')) {
    if (line.trim().startsWith('CARD:')) {
      const pieces = line.trim().slice(5).split('|').map((part) => part.trim());
      if (pieces[0]) {
        cards.push({
          id: 'card-' + pieces.join('-'),
          title: pieces[0],
          category: pieces[1] || '',
          location: pieces[2] || '',
          budget: Number(pieces[3]) || 0,
          description: '',
          availableTime: '',
          image: '',
        });
      }
      continue;
    }
    kept.push(line);
  }
  return { cards, text: kept.join('\n').trim() };
}

export default function ChatBubble({ currentMessage, nextMessage, previousMessage, position }) {
  const isUser = position === 'right';
  const samePrevious =
    previousMessage &&
    previousMessage.user &&
    currentMessage.user &&
    String(previousMessage.user._id) === String(currentMessage.user._id);
  const sameNext =
    nextMessage &&
    nextMessage.user &&
    currentMessage.user &&
    String(nextMessage.user._id) === String(currentMessage.user._id);
  const isFirst = !samePrevious;
  const isLast = !sameNext;

  const { cards, text } = cardLinesFrom(currentMessage.text);
  const image = currentMessage.image;
  const audio = currentMessage.audio;
  const R = radii.chatBubble;
  const corner = 5;

  const bubbleStyle = [
    styles.bubble,
    isUser ? styles.bubbleUser : styles.bubbleModel,
    isUser
      ? {
          borderTopRightRadius: isFirst ? R : corner,
          borderBottomRightRadius: isLast ? R : corner,
        }
      : {
          borderTopLeftRadius: isFirst ? R : corner,
          borderBottomLeftRadius: isLast ? R : corner,
        },
  ];

  return (
    <Animated.View
      entering={FadeInDown.duration(220)}
      layout={LinearTransition.duration(180)}
      style={[
        styles.wrap,
        isUser ? styles.wrapRight : styles.wrapLeft,
        { marginTop: isFirst ? spacing.sm : 2 },
      ]}
    >
      <View style={bubbleStyle}>
        {image ? (
          <Image
            source={{
              uri: image.uri || 'data:' + (image.mimeType || 'image/jpeg') + ';base64,' + image.base64,
            }}
            style={styles.image}
            resizeMode="cover"
            onLayout={image.onLayout}
          />
        ) : null}
        {text !== '' ? (
          <Text style={isUser ? styles.textUser : styles.textModel}>{text}</Text>
        ) : null}
        {audio ? (
          <View style={styles.audioRow}>
            <Ionicons name="mic" size={16} color={isUser ? colors.accentSoft : colors.primary} />
            <Text style={isUser ? styles.audioTextUser : styles.audioTextModel}>Voice note</Text>
          </View>
        ) : null}
      </View>
      {cards.map((card) => (
        <View key={card.id} style={styles.cardWrap}>
          <ExperienceCard experience={card} />
        </View>
      ))}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    maxWidth: '88%',
  },
  wrapLeft: {
    alignSelf: 'flex-start',
  },
  wrapRight: {
    alignSelf: 'flex-end',
  },
  bubble: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    minWidth: 56,
  },
  bubbleUser: {
    backgroundColor: colors.primary,
    borderTopLeftRadius: radii.chatBubble,
    borderBottomLeftRadius: radii.chatBubble,
  },
  bubbleModel: {
    backgroundColor: colors.card,
    borderTopRightRadius: radii.chatBubble,
    borderBottomRightRadius: radii.chatBubble,
    borderWidth: 1,
    borderColor: colors.border,
  },
  textUser: {
    ...typography.body,
    color: colors.textOnPrimary,
  },
  textModel: {
    ...typography.body,
    color: colors.text,
  },
  image: {
    width: 220,
    height: 160,
    borderRadius: radii.sm,
    marginBottom: spacing.sm,
    backgroundColor: colors.accentSoft,
  },
  audioRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  audioTextUser: {
    ...typography.caption,
    color: colors.accentSoft,
  },
  audioTextModel: {
    ...typography.caption,
    color: colors.textMuted,
  },
  cardWrap: {
    width: 260,
    marginTop: spacing.sm,
  },
});
