import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Pressable, StatusBar, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useEmployeeProfile } from './useEmployeeProfile';
import { monthName } from './utils';

type Props = {
  title: string;
  subtitle: string;
  /** When given (with onShift) the month switcher is shown. */
  month?: Date;
  onShift?: (delta: number) => void;
};

/**
 * Header block matching the other attendance screens (select-employee, face-punch):
 * back / title / bell / settings row, then the employee row (+ month switcher).
 */
export function MonthTrendsHeader({ title, subtitle, month, onShift }: Props) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { employeeId, name, location } = useEmployeeProfile();

  return (
    <View className="bg-[#14231c] px-4 pb-4" style={{ paddingTop: insets.top + 14 }}>
      <StatusBar barStyle="light-content" backgroundColor="#14231c" />

      <View className="flex-row items-center gap-3.5">
        <Pressable onPress={() => router.back()} hitSlop={8} className="w-7 h-7 items-center justify-center">
          <Ionicons name="arrow-back" size={22} color="#fff" />
        </Pressable>
        <View className="flex-1">
          <Text className="text-white text-[18px] font-bold" numberOfLines={1}>{title}</Text>
          <Text className="text-[#b8c7bf] text-xs mt-0.5" numberOfLines={1}>{subtitle}</Text>
        </View>
        <View className="flex-row items-center gap-3.5">
          <Pressable onPress={() => router.push('/(tabs-lite)/notifications' as any)} hitSlop={8}>
            <Ionicons name="notifications-outline" size={20} color="#fff" />
          </Pressable>
          <Pressable onPress={() => router.push('/(tabs-lite)/settings' as any)} hitSlop={8}>
            <Ionicons name="settings-outline" size={20} color="#fff" />
          </Pressable>
        </View>
      </View>

      <View className="flex-row items-center mt-4">
        <View className="w-11 h-11 rounded-full bg-[#e9f4ec] items-center justify-center">
          <Ionicons name="person-outline" size={22} color="#14231c" />
        </View>
        <View className="flex-1 mx-2.5">
          <Text className="text-[15px] font-bold text-white" numberOfLines={1}>{name}</Text>
          <Text className="text-xs text-[#b8c7bf]" numberOfLines={1}>
            ID {employeeId}{location ? ` · ${location}` : ''}
          </Text>
        </View>
        {month && onShift && (
          <View className="flex-row items-center bg-[#25342d] rounded-xl">
            <Pressable onPress={() => onShift(-1)} accessibilityLabel="Previous month" className="w-8 h-11 items-center justify-center">
              <Ionicons name="chevron-back" size={18} color="#c5d1ca" />
            </Pressable>
            <Text className="text-[13px] font-bold text-white min-w-[62px] text-center">
              {monthName(month)} {month.getFullYear()}
            </Text>
            <Pressable onPress={() => onShift(1)} accessibilityLabel="Next month" className="w-8 h-11 items-center justify-center">
              <Ionicons name="chevron-forward" size={18} color="#c5d1ca" />
            </Pressable>
          </View>
        )}
      </View>
    </View>
  );
}
