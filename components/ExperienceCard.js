import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useVault } from '../context/VaultContext';

const colors = {
  card: '#FFFFFF',
  text: '#1E1B2E',
  muted: '#6E6A8A',
  border: '#EDEBFA',
  icon: '#5B4FE9',
  heart: '#FF6B4A',
  placeholder: '#ECEAFF',
};

export default function ExperienceCard({ experience, onEdit, onDelete }) {
  const { isSaved, toggleSave } = useVault();
  const id = experience ? experience.id : null;
  const title = experience?.title || '';
  const description = experience?.description || '';
  const category = experience?.category || '';
  const location = experience?.location || '';
  const budget = experience?.budget || 0;
  const availableTime = experience?.availableTime || '';
  const image = experience?.image || '';
  const saved = isSaved(id);

  return (
    <View style={styles.card}>
      <View style={styles.imageWrap}>
        {image !== '' ? (
          <Image source={{ uri: image }} style={styles.image} />
        ) : (
          <View style={[styles.image, styles.imageFallback]}>
            <Ionicons name="image" size={36} color={colors.muted} />
          </View>
        )}
        <Pressable
          style={({ pressed }) => [styles.heartButton, pressed && styles.heartPressed]}
          onPress={() => toggleSave(experience)}
          accessibilityRole="button"
          accessibilityLabel={saved ? 'Remove from vault' : 'Save to vault'}
          accessibilityState={{ selected: saved }}
        >
          <Ionicons
            name={saved ? 'heart' : 'heart-outline'}
            size={22}
            color={saved ? colors.heart : colors.muted}
          />
        </Pressable>
      </View>
      <View style={styles.body}>
        <View style={styles.titleRow}>
          <Text style={styles.title}>{title}</Text>
          {onEdit || onDelete ? (
            <View style={styles.actions}>
              {onEdit ? (
                <Pressable
                  style={({ pressed }) => [styles.actionButton, pressed && styles.actionPressed]}
                  onPress={() => onEdit(experience)}
                  accessibilityRole="button"
                  accessibilityLabel="Edit experience"
                >
                  <Ionicons name="pencil" size={18} color={colors.icon} />
                </Pressable>
              ) : null}
              {onDelete ? (
                <Pressable
                  style={({ pressed }) => [styles.actionButton, pressed && styles.actionPressed]}
                  onPress={() => onDelete(experience)}
                  accessibilityRole="button"
                  accessibilityLabel="Delete experience"
                >
                  <Ionicons name="trash" size={18} color={colors.icon} />
                </Pressable>
              ) : null}
            </View>
          ) : null}
        </View>
        <Text style={styles.metaLine}>
          {category}
          {category !== '' && location !== '' ? ' • ' : ''}
          {location}
        </Text>
        <View style={styles.factsRow}>
          <Text style={styles.budget}>{'\u20B9'}{budget}</Text>
          {availableTime !== '' ? <Text style={styles.time}>{availableTime}</Text> : null}
        </View>
        <Text style={styles.description} numberOfLines={3}>
          {description}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: '#2A2550',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  imageWrap: {
    position: 'relative',
  },
  image: {
    width: '100%',
    height: 160,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    backgroundColor: colors.placeholder,
  },
  imageFallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  heartButton: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heartPressed: {
    opacity: 0.7,
  },
  body: {
    padding: 14,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  title: {
    flex: 1,
    fontSize: 17,
    fontWeight: '700',
    color: colors.text,
    lineHeight: 23,
  },
  actions: {
    flexDirection: 'row',
    marginLeft: 8,
  },
  actionButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.placeholder,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 6,
  },
  actionPressed: {
    opacity: 0.7,
  },
  metaLine: {
    fontSize: 13,
    color: colors.muted,
    marginTop: 4,
  },
  factsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
  },
  budget: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.icon,
    marginRight: 12,
  },
  time: {
    fontSize: 13,
    color: colors.muted,
  },
  description: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.muted,
    marginTop: 8,
  },
});
