import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Pressable, StatusBar, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BankDetailsBody } from '../../bank-details/_components/BankDetailsBody';

export default function EwaBankDetailsPage() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  return (
    <View className="flex-1 bg-[#f1f5f9]">
      <StatusBar barStyle="light-content" backgroundColor="#0b1c4e" />

      <View className="bg-[#0b1c4e] px-4 pb-[18px]" style={{ paddingTop: insets.top + 12 }}>
        <View className="flex-row justify-between items-center">
          <View className="flex-row items-center gap-3">
            <Pressable onPress={() => router.push('/(tabs-lite)/ewa' as any)} hitSlop={8} className="w-8 h-8 rounded-full bg-white/[0.12] items-center justify-center">
              <Ionicons name="arrow-back" size={18} color="#fff" />
            </Pressable>
            <View>
              <Text className="text-white text-[17px] font-bold">Bank details</Text>
              <Text className="text-[#93b4d8] text-[11px] mt-[2px]">
                {new Date().toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })}
              </Text>
            </View>
          </View>
          <View className="flex-row gap-4">
            <Pressable hitSlop={8} onPress={() => router.push('/(tabs-lite)/notifications' as any)}>
              <Ionicons name="notifications-outline" size={20} color="#fff" />
            </Pressable>
            <Pressable hitSlop={8}>
              <Ionicons name="settings-outline" size={20} color="#fff" />
            </Pressable>
          </View>
        </View>
      </View>

      <BankDetailsBody />
    </View>
  );
}
