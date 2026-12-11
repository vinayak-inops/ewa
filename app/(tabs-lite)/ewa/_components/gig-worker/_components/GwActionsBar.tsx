import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

const ACTIONS = [
  { label: 'Payout preview', icon: 'card-outline'          as const, route: '/(tabs-lite)/ewa/payday-preview'    },
  { label: 'Order history',  icon: 'document-text-outline' as const, route: '/(tabs-lite)/ewa/all-transactions'  },
  { label: 'Fuel & recharge',icon: 'flash-outline'         as const, route: '/(tabs-lite)/ewa/bank-details'      },
];

export function GwActionsBar() {
  const router = useRouter();

  return (
    <View className="flex-row gap-2">
      {ACTIONS.map((a) => (
        <Pressable
          key={a.label}
          onPress={() => router.push(a.route as any)}
          android_ripple={{ color: '#f8faf9' }}
          className="flex-1 border border-[#e7e7e7] rounded-xl bg-white py-3 px-[6px] items-center gap-[6px]"
        >
          <Ionicons name={a.icon} size={20} color="#1b5e46" />
          <Text className="text-[11px] font-semibold text-[#1a1a1a] text-center">{a.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}
