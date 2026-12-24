import { Ionicons } from '@expo/vector-icons';
import { Pressable, Text, View } from 'react-native';

/** Full-screen state when neither the summary nor the day-wise data came back for the month. */
export function EmptyMonth({ monthLabel, failed, onRetry }: { monthLabel: string; failed: boolean; onRetry: () => void }) {
  return (
    <View className="flex-1 items-center justify-center px-8">
      <View className="w-24 h-24 rounded-full bg-white items-center justify-center" style={{ elevation: 2 }}>
        <Ionicons name={failed ? 'cloud-offline-outline' : 'calendar-outline'} size={40} color="#66716b" />
      </View>
      <Text className="text-[17px] font-bold text-gray-900 mt-5 text-center">
        {failed ? "Couldn't load this month's information" : 'No information found for this month'}
      </Text>
      <Text className="text-[13px] text-gray-500 mt-1.5 text-center">
        {failed
          ? 'Check your connection and try again.'
          : `We couldn't find any attendance records for ${monthLabel}.`}
      </Text>
      <Pressable onPress={onRetry} className="mt-6 flex-row items-center px-6 h-11 rounded-xl bg-[#1e6b3e]" style={{ gap: 8 }}>
        <Ionicons name="refresh" size={16} color="#fff" />
        <Text className="text-sm font-bold text-white">Try again</Text>
      </Pressable>
    </View>
  );
}
