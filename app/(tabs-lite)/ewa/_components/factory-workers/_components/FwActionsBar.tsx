import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

const ACTIONS = [
  { label: 'Payday',     icon: 'card-outline'          as const, route: '/(tabs-lite)/ewa/payday-preview' },
  { label: 'Attendance', icon: 'calendar-outline'      as const, route: '/(tabs-lite)/ewa/attendance'     },
  { label: 'Payslip',    icon: 'document-text-outline' as const, route: '/(tabs-lite)/ewa/claim-rules'    },
  { label: 'Canteen',    icon: 'restaurant-outline'    as const, route: '/(tabs-lite)/ewa/bank-details'   },
];

export function FwActionsBar() {
  const router = useRouter();

  return (
    <View className="flex-row gap-2 mb-3">
      {ACTIONS.map((a) => (
        <Pressable
          key={a.label}
          onPress={() => router.push(a.route as any)}
          className="flex-1 bg-white border border-[#e6e8ee] rounded-xl py-3 px-1 items-center gap-[6px]"
        >
          <Ionicons name={a.icon} size={22} color="#1a2a5c" />
          <Text className="text-xs font-medium text-[#141a2b] text-center">{a.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}
