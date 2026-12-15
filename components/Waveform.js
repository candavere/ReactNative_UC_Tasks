import React from 'react';
import { StyleSheet, View } from 'react-native';
import { colors, spacing } from '../theme';

export default function Waveform({ levels }) {
  return (
    <View style={styles.row} accessibilityLabel="Recording level" accessibilityRole="text">
      {(levels || []).map((level, index) => (
        <View
          key={index}
          style={[styles.bar, { height: 4 + Math.max(0, Math.min(1, level)) * 22 }]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    height: 30,
    paddingHorizontal: spacing.md,
  },
  bar: {
    width: 4,
    borderRadius: 2,
    backgroundColor: colors.primary,
  },
});
