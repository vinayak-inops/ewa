import { Ionicons } from '@expo/vector-icons';
import { Pressable, Text, View } from 'react-native';

type Props = { onRetry: () => void };

export function ErrorState({ onRetry }: Props) {
  return (
    <View className="flex-1 items-center justify-center px-9 pt-20 gap-3">
      <View className="w-[72px] h-[72px] rounded-full bg-white items-center justify-center mb-1"
        style={{ shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 2 }}>
        <Ionicons name="wifi-outline" size={32} color="#dc2626" />
      </View>
      <Text className="text-[17px] font-bold text-[#1b2033] text-center">Couldn't load your history</Text>
      <Text className="text-[13px] text-blue-700 text-center leading-5">
        Check your internet connection and try again.{'\n'}
        Your punches are safe and will show once you're back online.
      </Text>
      <Pressable onPress={onRetry} className="flex-row items-center gap-2 bg-[#1b2033] rounded-[10px] py-[13px] px-6 mt-1">
        <Ionicons name="refresh-outline" size={16} color="#fff" />
        <Text className="text-white text-sm font-semibold">Try again</Text>
      </Pressable>
    </View>
  );
}
