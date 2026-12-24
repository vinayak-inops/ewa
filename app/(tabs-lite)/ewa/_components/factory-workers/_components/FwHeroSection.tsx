import { Ionicons } from '@expo/vector-icons';
import { Pressable, Text, View } from 'react-native';

type Props = {
  employeeName: string;
  availableBalance: string;
  limitBalance: string;
  takenBalance: string;
  limitAmount: number;
  takenAmount: number;
  presentDays: number;
  totalDays: number;
  shiftLabel: string;
  shiftTime: string;
  punchInTime: string;
  gateLabel: string;
  paddingTop: number;
  onWithdraw: () => void;
};

export function FwHeroSection({
  employeeName,
  availableBalance,
  limitAmount,
  takenAmount,
  presentDays,
  totalDays,
  shiftLabel,
  shiftTime,
  punchInTime,
  gateLabel,
  paddingTop,
  onWithdraw,
}: Props) {
  const progressPercent = limitAmount > 0 ? Math.min((takenAmount / limitAmount) * 100, 100) : 0;

  return (
    <View className="bg-[#1a2a5c] px-4 pb-[18px] rounded-b-[22px]" style={{ paddingTop: paddingTop + 20 }}>
      {/* Greeting row */}
      <View className="flex-row justify-between items-center mb-[14px]">
        <Text className="text-white text-[18px] font-bold">Namaste, {employeeName || '[Name]'}</Text>
        <View className="flex-row gap-2">
          <Pressable hitSlop={6} className="h-8 min-w-[32px] px-2 border border-white/35 rounded-full items-center justify-center">
            <Ionicons name="language-outline" size={16} color="#fff" />
          </Pressable>
          <Pressable hitSlop={6} className="h-8 min-w-[32px] px-2 border border-white/35 rounded-full items-center justify-center">
            <Ionicons name="notifications-outline" size={16} color="#fff" />
          </Pressable>
        </View>
      </View>

      {/* Shift card */}
      <View className="bg-[#24366e] border border-white/[0.08] rounded-xl px-3 py-[10px] mb-4 gap-[3px]">
        <View className="flex-row items-center gap-2">
          <View className="w-2 h-2 rounded-full bg-[#22c55e]" />
          <Text className="text-white text-[14px] font-semibold">{shiftLabel} · {shiftTime}</Text>
        </View>
        <Text className="text-white/70 text-[12px] pl-4">
          Punched in {punchInTime} at {gateLabel} · counted today
        </Text>
      </View>

      {/* Balance */}
      <Text className="text-white/75 text-[13px] mb-[2px]">Available to withdraw</Text>
      <Text className="text-white text-[36px] font-extrabold tracking-[-0.5px] mb-[10px]">{availableBalance}</Text>

      {/* Progress bar */}
      <View className="h-[6px] bg-white/[0.18] rounded-full overflow-hidden mb-[6px]">
        <View className={`h-full bg-[#f5a524] rounded-full w-[${progressPercent}%]`} />
      </View>
      <Text className="text-white/85 text-[12px] mb-[14px]">
        {presentDays} of {totalDays} working days counted this month
      </Text>

      {/* Withdraw button */}
      <Pressable
        onPress={onWithdraw}
        android_ripple={{ color: '#e2e8f0' }}
        className="w-full bg-white rounded-xl py-[14px] items-center justify-center"
      >
        <Text className="text-[#1a2a5c] text-[15px] font-semibold">Withdraw to bank</Text>
      </Pressable>
    </View>
  );
}
