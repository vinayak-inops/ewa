import { Ionicons } from '@expo/vector-icons';
import { Pressable, Text, View } from 'react-native';

type Props = {
  projectName: string;
  area: string;
  role: string;
  ratePerDay: string;
  availableBalance: string;
  payoutLabel: string;
  paddingTop: number;
  onTakeWage: () => void;
};

export function CwHero({
  projectName,
  area,
  role,
  ratePerDay,
  availableBalance,
  payoutLabel,
  paddingTop,
  onTakeWage,
}: Props) {
  return (
    <View className="bg-[#3b2a1e] px-4 pb-[22px] rounded-b-[22px]" style={{ paddingTop: paddingTop + 20 }}>
      {/* Project row */}
      <View className="flex-row items-center gap-3 mb-4">
        <View className="w-10 h-10 rounded-[10px] bg-[#f59e0b] items-center justify-center shrink-0">
          <Ionicons name="construct-outline" size={22} color="#2b1e15" />
        </View>
        <View className="flex-1">
          <Text className="text-[16px] font-bold text-white">{projectName || '[Project name]'}</Text>
          <Text className="text-[12px] text-[#c9bcb0] mt-[2px]">
            {area || '[Area]'} · {role || 'Mason'} · {ratePerDay}/day
          </Text>
        </View>
      </View>

      {/* Balance */}
      <Text className="text-[13px] text-[#d8ccc1] mb-1">Available to take now</Text>
      <Text className="text-[38px] font-extrabold text-white tracking-[-0.5] leading-[44px]">{availableBalance}</Text>
      <Text className="text-[12px] font-semibold text-[#f59e0b] mt-[2px] mb-4">{payoutLabel}</Text>

      {/* CTA */}
      <Pressable
        onPress={onTakeWage}
        android_ripple={{ color: '#e98a00' }}
        className="w-full bg-[#f59e0b] rounded-xl py-[15px] items-center"
      >
        <Text className="text-[#2b1e15] text-[16px] font-bold">Take today's wage</Text>
      </Pressable>
    </View>
  );
}
