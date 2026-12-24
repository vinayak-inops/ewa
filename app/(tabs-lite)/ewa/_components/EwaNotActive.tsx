import { Ionicons } from '@expo/vector-icons';
import { Linking, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export function EwaNotActive() {
  const insets = useSafeAreaInsets();

  return (
    <View className="flex-1 bg-white" style={{ paddingTop: insets.top }}>
      {/* Header */}
      <View className="flex-row justify-between items-center px-5 py-[14px] border-b border-[#f1f5f9]">
        <Text className="text-[16px] font-bold text-[#0f172a]">Earned Wage Access</Text>
        <Text className="text-[13px] font-semibold text-[#f97316]">Not active</Text>
      </View>

      {/* Illustration */}
      <View className="items-center justify-center py-9 bg-white">
        <View className="w-[180px] h-[180px] rounded-full bg-[#e8edf8] items-center justify-center">
          <View className="absolute w-[108px] h-7 rounded-[8px] bg-[#7b9fd4] top-[54px] left-9" />
          <View className="absolute w-[112px] h-[72px] rounded-[10px] bg-[#1e3a8a] items-start justify-start p-[10px] top-16 left-[34px]">
            <View className="w-8 h-[10px] rounded-[3px] bg-white opacity-35 mt-[6px]" />
          </View>
          <View className="absolute bottom-9 right-7 w-[34px] h-[34px] rounded-full bg-[#f59e0b] items-center justify-center border-[3px] border-[#e8edf8] elevation-3">
            <Ionicons name="lock-closed" size={16} color="#fff" />
          </View>
        </View>
      </View>

      {/* Body */}
      <View className="flex-1 items-center px-7 pt-2">
        <Text className="text-[22px] font-extrabold text-[#0f172a] text-center leading-8 mb-3">
          Salary++ isn't switched on for{'\n'}your company yet
        </Text>

        <Text className="text-[13px] text-[#64748b] text-center leading-[21px] mb-8">
          Your employer decides whether to offer early salary access. Once they turn it on, you can take part of the salary you've already earned — before payday.
        </Text>

        <Pressable
          android_ripple={{ color: 'rgba(255,255,255,0.2)' }}
          onPress={() => {}}
          className="flex-row items-center justify-center gap-2 bg-[#0a1c63] rounded-xl py-[15px] w-full mb-3"
        >
          <Ionicons name="send-outline" size={16} color="#fff" />
          <Text className="text-white text-[15px] font-semibold">Ask my HR to enable it</Text>
        </Pressable>

        <Pressable
          android_ripple={{ color: 'rgba(10,28,99,0.06)' }}
          onPress={() => {}}
          className="flex-row items-center justify-center gap-2 bg-white rounded-xl py-[14px] w-full border border-[#e2e8f0] mb-6"
        >
          <Ionicons name="notifications-outline" size={18} color="#0f172a" />
          <Text className="text-[#0f172a] text-[15px] font-medium">Notify me when it's available</Text>
        </Pressable>

        <Text className="text-[12px] text-[#94a3b8] text-center">
          Questions? Write to{' '}
          <Text
            className="text-[#f97316] font-medium"
            onPress={() => Linking.openURL('mailto:support@inops.tech')}
          >
            support@inops.tech
          </Text>
        </Text>
      </View>
    </View>
  );
}
