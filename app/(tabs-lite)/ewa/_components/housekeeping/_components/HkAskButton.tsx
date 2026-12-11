import { Ionicons } from '@expo/vector-icons';
import { Pressable, Text } from 'react-native';

type Props = {
  onPress?: () => void;
};

export function HkAskButton({ onPress }: Props) {
  return (
    <Pressable
      onPress={onPress}
      android_ripple={{ color: '#2e2b50' }}
      className="absolute bottom-5 right-4 flex-row items-center gap-2 bg-[#1f1d3a] rounded-full py-3 px-[18px] elevation-8"
    >
      <Ionicons name="mic-outline" size={16} color="#fff" />
      <Text className="text-white text-[14px] font-bold">Ask</Text>
    </Pressable>
  );
}
