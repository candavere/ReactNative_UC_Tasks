import React, { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors } from '../theme';

export default function ChatBackground() {
  const [phase, setPhase] = useState(0);

  useEffect(() => {
    const started = Date.now();
    const timer = setInterval(() => {
      const seconds = (Date.now() - started) / 1000;
      setPhase((Math.sin(seconds * 0.35) + 1) / 2);
    }, 60);
    return () => clearInterval(timer);
  }, []);

  return (
    <LinearGradient
      colors={[colors.background, '#E8E4FF', '#F7F6FD']}
      start={[0, phase * 0.4]}
      end={[1, 0.55 + phase * 0.45]}
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
    />
  );
}
