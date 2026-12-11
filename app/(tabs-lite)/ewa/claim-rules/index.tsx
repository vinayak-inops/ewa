import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { ClaimRulesBody } from '../../claim-rules/_components/ClaimRulesBody';

export default function EwaClaimRulesPage() {
  const router = useRouter();

  return (
    <View className="flex-1 bg-[#0a1c63]">
      <View className="pt-[58px] px-4 pb-[14px]">
        <View className="flex-row justify-between items-center">
          <View className="flex-row items-center gap-2">
            <Pressable onPress={() => router.push('/(tabs-lite)/ewa' as any)} hitSlop={8} className="w-8 h-8 rounded-full items-center justify-center bg-white/[0.18] border border-white/[0.22]">
              <Ionicons name="arrow-back" size={18} color="#fff" />
            </Pressable>
            <Text className="text-white text-[19px] font-extrabold">Earned Wage Access</Text>
          </View>
          <View className="flex-row gap-[14px]">
            <Pressable hitSlop={8} onPress={() => router.push('/(tabs-lite)/notifications' as any)}>
              <Ionicons name="notifications-outline" size={18} color="#fff" />
            </Pressable>
            <Ionicons name="settings-outline" size={18} color="#fff" />
          </View>
        </View>
      </View>

      <ClaimRulesBody />
    </View>
  );
}
