import React, { useEffect, useRef } from 'react';
import { Animated, StyleProp, ViewStyle, TouchableOpacityProps } from 'react-native';
import AnimatedCard from './AnimatedCard';

interface PulseButtonProps extends TouchableOpacityProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

export default function PulseButton({ children, style, ...props }: PulseButtonProps) {
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.03,
          duration: 1000,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, [pulseAnim]);

  return (
    <Animated.View style={[{ transform: [{ scale: pulseAnim }] }]}>
      <AnimatedCard style={style} {...props}>
        {children}
      </AnimatedCard>
    </Animated.View>
  );
}
