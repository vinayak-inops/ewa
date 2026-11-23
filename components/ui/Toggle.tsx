import { useEffect, useRef } from 'react';
import { Animated, Pressable } from 'react-native';

type Props = {
  value: boolean;
  onValueChange: (v: boolean) => void;
  disabled?: boolean;
};

export function Toggle({ value, onValueChange, disabled }: Props) {
  const anim = useRef(new Animated.Value(value ? 1 : 0)).current;

  useEffect(() => {
    Animated.timing(anim, {
      toValue: value ? 1 : 0,
      duration: 180,
      useNativeDriver: false,
    }).start();
  }, [value]);

  const translateX = anim.interpolate({ inputRange: [0, 1], outputRange: [0, 18] });
  const bgColor    = anim.interpolate({ inputRange: [0, 1], outputRange: ['#d5d9e0', '#1f6b3a'] });

  return (
    <Pressable
      onPress={() => { if (!disabled) onValueChange(!value); }}
      hitSlop={6}
      style={{ opacity: disabled ? 0.45 : 1, flexShrink: 0 }}
    >
      <Animated.View style={{
        width: 44, height: 26, borderRadius: 13,
        backgroundColor: bgColor,
        justifyContent: 'center',
        paddingHorizontal: 3,
      }}>
        <Animated.View style={{
          width: 20, height: 20, borderRadius: 10,
          backgroundColor: '#fff',
          shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 3,
          shadowOffset: { width: 0, height: 1 },
          elevation: 2,
          transform: [{ translateX }],
        }} />
      </Animated.View>
    </Pressable>
  );
}
