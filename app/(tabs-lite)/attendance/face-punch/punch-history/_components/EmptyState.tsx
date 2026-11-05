import { Ionicons } from '@expo/vector-icons';
import { Pressable, Text, View } from 'react-native';

type Props = { onGoBack: () => void };

export function EmptyState({ onGoBack }: Props) {
  return (
    <View className="flex-1 items-center justify-center px-9 pt-20 gap-3">
      <View className="w-[72px] h-[72px] rounded-full bg-white items-center justify-center mb-1"
        style={{ shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 2 }}>
        <Ionicons name="time-outline" size={32} color="#6b7280" />
      </View>
      <Text className="text-[17px] font-bold text-[#1b2033] text-center">No punches yet</Text>
      <Text className="text-[13px] text-blue-700 text-center leading-5">
        Your punch in and punch out records will show{'\n'}here after your first face punch.
      </Text>
      <Pressable onPress={onGoBack} className="flex-row items-center gap-2 bg-[#1b2033] rounded-[10px] py-[13px] px-6 mt-1">
        <Ionicons name="scan-circle-outline" size={16} color="#fff" />
        <Text className="text-white text-sm font-semibold">Go to Face punch</Text>
      </Pressable>
    </View>
  );
}
