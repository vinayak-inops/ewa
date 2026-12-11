import { Ionicons } from '@expo/vector-icons';
import { Pressable, Text, View } from 'react-native';

type Props = {
  availableBalance: string;
  limitBalance: string;
  takenBalance: string;
  limitAmount: number;
  takenAmount: number;
  onWithdraw: () => void;
};

export function EwaHeroCard({
  availableBalance,
  limitBalance,
  takenBalance,
  limitAmount,
  takenAmount,
  onWithdraw,
}: Props) {
  const progressPercent = limitAmount > 0 ? Math.min((takenAmount / limitAmount) * 100, 100) : 0;
  const updatedTime = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });

  return (
    <View className="px-1 pb-1">
      {/* Available to withdraw */}
      <Text className="text-[#c8ddf0] text-[13px] font-medium mb-1">Available to withdraw</Text>
      <Text className="text-white text-[42px] font-extrabold tracking-[-1px] mb-[6px]">{availableBalance}</Text>
      <Text className="text-[#b8d0e8] text-[11px] mb-4">
        Updated today, {updatedTime} · based on your attendance
      </Text>

      {/* Progress bar */}
      <View className="h-1 bg-white/[0.15] rounded-sm overflow-hidden mb-2">
        <View className={`h-full bg-[#f59e0b] rounded-sm w-[${progressPercent}%]`} />
      </View>

      {/* Withdrawn + Cycle limit row */}
      <View className="flex-row justify-between items-center mb-5">
        <View className="flex-row items-center gap-[6px]">
          <View className="w-2 h-2 rounded-full bg-[#f59e0b]" />
          <Text className="text-[#c8ddf0] text-xs font-medium">{takenBalance} withdrawn</Text>
        </View>
        <Text className="text-[#c8ddf0] text-xs font-medium">Cycle limit {limitBalance}</Text>
      </View>

      {/* Withdraw button */}
      <Pressable
        onPress={onWithdraw}
        android_ripple={{ color: '#e2e8f0' }}
        className="flex-row items-center justify-center gap-2 bg-white rounded-[14px] py-[14px] mx-1 mb-2"
      >
        <Ionicons name="arrow-down-circle-outline" size={18} color="#0f172a" />
        <Text className="text-[#0f172a] text-[15px] font-bold">Withdraw to bank</Text>
      </Pressable>
    </View>
  );
}
