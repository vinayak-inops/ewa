import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

const ACTIONS = [
  { label: 'Attendance', icon: 'calendar-outline'    as const, route: '/(tabs-lite)/ewa/attendance'     },
  { label: 'Bank',       icon: 'business-outline'    as const, route: '/(tabs-lite)/ewa/bank-details'   },
  { label: 'Guide',      icon: 'help-circle-outline' as const, route: '/(tabs-lite)/ewa/claim-rules'    },
  { label: 'Payday',     icon: 'cash-outline'        as const, route: '/(tabs-lite)/ewa/payday-preview' },
];

export function EwaActionsBar() {
  const router = useRouter();

  return (
    <View className="flex-row gap-2 mb-3">
      {ACTIONS.map((a) => (
        <Pressable
          key={a.label}
          onPress={() => router.push(a.route as any)}
          className="flex-1 items-center justify-center gap-2 py-[14px] px-[6px] bg-white border border-[#e3e8f0] rounded-xl elevation-2 active:elevation-4"
        >
          <View className="w-10 h-10 rounded-[10px] bg-[#eff6ff] items-center justify-center">
            <Ionicons name={a.icon} size={20} color="#2563eb" />
          </View>
          <Text className="text-xs font-semibold text-[#1e293b] text-center">{a.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}
