import { Pressable, Text, View } from 'react-native';

type Props = {
  availableBalance: string;
  paydayLabel: string;
  usedAmount: string;
  totalAmount: string;
  usedPercent: number;
  onWithdraw: () => void;
  onPaydayPreview: () => void;
};

export function OaSalaryCard({
  availableBalance,
  paydayLabel,
  usedAmount,
  totalAmount,
  usedPercent,
  onWithdraw,
  onPaydayPreview,
}: Props) {
  const fillWidth = Math.min(Math.max(usedPercent, 2), 100);

  return (
    <View className="border border-[#e6e8ef] rounded-[14px] bg-white p-4">
      {/* Top row */}
      <View className="flex-row justify-between items-start">
        <View>
          <Text className="text-[12px] text-[#6b7280]">Available from your salary</Text>
          <Text className="text-[34px] font-bold text-[#12172b] tracking-[-0.5px] mt-[2px]">{availableBalance}</Text>
        </View>
        <View className="bg-[#f1f2f6] rounded-[6px] px-2 py-1">
          <Text className="text-[11px] text-[#6b7280]">Paid {paydayLabel}</Text>
        </View>
      </View>

      {/* Progress track */}
      <View className="h-[6px] rounded-full bg-[#e3e6ec] overflow-hidden mt-[10px]">
        <View className={`h-full rounded-full bg-[#1b2559] w-[${fillWidth}%]`} />
      </View>
      <Text className="text-[11px] text-[#6b7280] mt-2">
        {usedAmount} of {totalAmount} used this month
      </Text>

      {/* Action buttons */}
      <View className="flex-row gap-[10px] mt-[14px]">
        <Pressable
          onPress={onWithdraw}
          android_ripple={{ color: '#2d3f8a' }}
          className="flex-1 rounded-[10px] py-[13px] px-[10px] items-center bg-[#1b2559]"
        >
          <Text className="text-[14px] font-semibold text-white">Withdraw</Text>
        </Pressable>
        <Pressable
          onPress={onPaydayPreview}
          android_ripple={{ color: '#eef0f8' }}
          className="flex-1 rounded-[10px] py-[13px] px-[10px] items-center bg-white border border-[#e6e8ef]"
        >
          <Text className="text-[14px] font-semibold text-[#1b2559]">Payday preview</Text>
        </Pressable>
      </View>
    </View>
  );
}
