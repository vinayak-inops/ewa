import { useRouter } from 'expo-router';
import React from 'react';
import { Text, TouchableOpacity } from 'react-native';

export function GatePassButton() {
  const router = useRouter();
  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={() => router.push('/(tabs-lite)/ewa' as any)}
      className="bg-amber-400 rounded-[14px] py-4 items-center justify-center mx-4 mb-5"
    >
      <Text className="text-[#1c1917] text-[15px] font-bold tracking-[0.3px]">
        Show gate pass
      </Text>
    </TouchableOpacity>
  );
}
