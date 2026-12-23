import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Text, TouchableOpacity, View } from 'react-native';

import { useScreenVisibility } from '@/hooks/auth/useScreenVisibility';

export function ShortcutsSection() {
  const router  = useRouter();
  const visible = useScreenVisibility();

  if (!visible.attendance && !visible.ewa && !visible.applications) return null;

  return (
    <View className="mt-6 mx-4 mb-2">
      <Text className="text-slate-400 text-[11px] font-bold tracking-[1.6px] mb-3">
        SHORTCUTS
      </Text>

      {visible.attendance && (
        <TouchableOpacity
          onPress={() => router.push('/(tabs-lite)/attendance/select-employee' as any)}
          activeOpacity={0.8}
          className="flex-row items-center bg-white rounded-xl px-4 py-4 mb-2.5"
        >
          <View className="mr-3">
            <Ionicons name="scan-outline" size={22} color="#374151" />
          </View>
          <Text className="text-[#0f172a] text-[15px] font-medium flex-1">Face punch</Text>
        </TouchableOpacity>
      )}

      {visible.ewa && (
        <View className="flex-row gap-2.5 mb-2.5">
          <TouchableOpacity
            onPress={() => router.push('/(tabs-lite)/ewa' as any)}
            activeOpacity={0.8}
            className="flex-1 bg-white rounded-xl p-4"
          >
            <View className="flex-row items-center mb-2.5">
              <Ionicons name="cash-outline" size={22} color="#374151" />
              <View className="ml-2 bg-[#1e3a5f] border border-[#2d5a8e] rounded-[20px] px-[7px] py-0.5">
                <Text className="text-[#bfdbfe] text-[9px] font-bold tracking-[0.4px]">Earn Wage</Text>
              </View>
            </View>
            <Text className="text-[#0f172a] text-[13px] font-medium">Salary++</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => router.push('/(tabs-lite)/reports' as any)}
            activeOpacity={0.8}
            className="flex-1 bg-white rounded-xl p-4"
          >
            <View className="mb-2.5">
              <Ionicons name="shield-checkmark-outline" size={22} color="#374151" />
            </View>
            <Text className="text-[#0f172a] text-[13px] font-medium">My documents</Text>
          </TouchableOpacity>
        </View>
      )}

      {!visible.ewa && (
        <View className="flex-row gap-2.5 mb-2.5">
          <TouchableOpacity
            onPress={() => router.push('/(tabs-lite)/reports' as any)}
            activeOpacity={0.8}
            className="flex-1 bg-white rounded-xl p-4"
          >
            <View className="mb-2.5">
              <Ionicons name="shield-checkmark-outline" size={22} color="#374151" />
            </View>
            <Text className="text-[#0f172a] text-[13px] font-medium">My documents</Text>
          </TouchableOpacity>
        </View>
      )}

      {(visible.applications || visible.attendance) && (
        <View className="flex-row gap-2.5">
          {visible.applications && (
            <TouchableOpacity
              onPress={() => router.push('/(tabs-lite)/applications' as any)}
              activeOpacity={0.8}
              className="flex-1 bg-white rounded-xl p-4"
            >
              <View className="mb-2.5">
                <Ionicons name="document-text-outline" size={22} color="#374151" />
              </View>
              <Text className="text-[#0f172a] text-[13px] font-medium">Application</Text>
            </TouchableOpacity>
          )}

          {visible.attendance && (
            <TouchableOpacity
              onPress={() => router.push('/(tabs-lite)/attendance' as any)}
              activeOpacity={0.8}
              className="flex-1 bg-white rounded-xl p-4"
            >
              <View className="mb-2.5">
                <Ionicons name="time-outline" size={22} color="#374151" />
              </View>
              <Text className="text-[#0f172a] text-[13px] font-medium">Attendance</Text>
            </TouchableOpacity>
          )}
        </View>
      )}
    </View>
  );
}
