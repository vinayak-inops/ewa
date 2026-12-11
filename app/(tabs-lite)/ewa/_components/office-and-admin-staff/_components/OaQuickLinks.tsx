import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

const LINKS = [
  { label: 'Payslips',    icon: 'document-text-outline' as const, route: '/(tabs-lite)/ewa/claim-rules'     },
  { label: 'Leave',       icon: 'calendar-outline'      as const, route: '/(tabs-lite)/ewa/attendance'      },
  { label: 'Attendance',  icon: 'time-outline'          as const, route: '/(tabs-lite)/ewa/attendance'      },
  { label: 'Pay bills',   icon: 'home-outline'          as const, route: '/(tabs-lite)/ewa/bank-details'    },
];

export function OaQuickLinks() {
  const router = useRouter();

  return (
    <View className="flex-row gap-2">
      {LINKS.map((link) => (
        <Pressable
          key={link.label}
          onPress={() => router.push(link.route as any)}
          android_ripple={{ color: '#eef0f8' }}
          className="flex-1 border border-[#e6e8ef] rounded-[12px] bg-[#f9fafc] py-3 px-1 items-center gap-[6px]"
        >
          <Ionicons name={link.icon} size={20} color="#1b2559" />
          <Text className="text-[11px] font-medium text-[#1b2559] text-center">{link.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}
