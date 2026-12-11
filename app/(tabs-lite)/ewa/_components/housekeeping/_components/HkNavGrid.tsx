import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

const TILES = [
  { label: 'My days',    icon: 'calendar-outline'      as const, route: '/(tabs-lite)/ewa/attendance'     },
  { label: 'My salary',  icon: 'card-outline'          as const, route: '/(tabs-lite)/ewa/payday-preview' },
  { label: 'Call help',  icon: 'call-outline'          as const, route: '/(tabs-lite)/ewa/claim-rules'    },
  { label: 'Send home',  icon: 'home-outline'          as const, route: '/(tabs-lite)/ewa/bank-details'   },
];

export function HkNavGrid() {
  const router = useRouter();

  return (
    <View className="flex-row flex-wrap gap-[10px]">
      {TILES.map((tile) => (
        <Pressable
          key={tile.label}
          onPress={() => router.push(tile.route as any)}
          android_ripple={{ color: '#faf8f5' }}
          className="w-[47.5%] bg-white border border-[#ece7df] rounded-[14px] py-5 px-2 items-center gap-[10px]"
        >
          <Ionicons name={tile.icon} size={26} color="#4a2a9a" />
          <Text className="text-[13px] font-semibold text-[#1d1b2e] text-center">{tile.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}
