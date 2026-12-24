import { Ionicons } from '@expo/vector-icons';
import { Pressable, Text, View } from 'react-native';

type Props = {
  cycleLabel: string;
  nextPayoutLabel: string;
  availableBalance: string;
  earnedBalance: string;
  todayAmount: string;
  todayOrders: number;
  paddingTop: number;
  onWithdraw: () => void;
};

export function GwHero({
  cycleLabel,
  nextPayoutLabel,
  availableBalance,
  earnedBalance,
  todayAmount,
  todayOrders,
  paddingTop,
  onWithdraw,
}: Props) {
  return (
    <View className="bg-[#14503c] px-4 pb-4 rounded-b-[20px]" style={{ paddingTop: paddingTop + 18 }}>
      {/* Top row */}
      <View className="flex-row justify-between items-start mb-4">
        <View>
          <Text className="text-[12px] text-[#9edcc0] font-medium">{cycleLabel}</Text>
          <Text className="text-[18px] font-bold text-white mt-[2px]">{nextPayoutLabel}</Text>
        </View>
        <Pressable hitSlop={8} className="w-9 h-9 rounded-full bg-white/[0.12] items-center justify-center">
          <Ionicons name="notifications-outline" size={18} color="#fff" />
        </Pressable>
      </View>

      {/* Amounts row */}
      <View className="flex-row justify-between gap-3 mb-[14px]">
        <View>
          <Text className="text-[12px] text-[#9edcc0] mb-1">Available now</Text>
          <Text className="text-[30px] font-extrabold text-white leading-[33px]">{availableBalance}</Text>
        </View>
        <View>
          <Text className="text-[12px] text-[#9edcc0] mb-1">Earned this cycle</Text>
          <Text className="text-[17px] font-bold text-white">{earnedBalance}</Text>
        </View>
      </View>

      {/* Today pill */}
      <View className="flex-row items-center gap-2 bg-white/10 rounded-[10px] px-[10px] py-2 mb-[14px]">
        <Ionicons name="trending-up-outline" size={16} color="#9edcc0" />
        <Text className="flex-1 text-[11.5px] text-[#e6f6ee] leading-4">
          <Text className="text-[#9edcc0] font-semibold">{todayAmount}</Text>
          {' '}from{' '}
          <Text className="text-[#9edcc0] font-semibold">{todayOrders}</Text>
          {' '}orders today · updates after each order
        </Text>
      </View>

      {/* UPI button */}
      <Pressable
        onPress={onWithdraw}
        android_ripple={{ color: '#d6f5e6' }}
        className="w-full bg-white rounded-xl py-[13px] items-center"
      >
        <Text className="text-[#0f3d2e] text-[14px] font-bold">Get it on UPI now</Text>
      </Pressable>
    </View>
  );
}
