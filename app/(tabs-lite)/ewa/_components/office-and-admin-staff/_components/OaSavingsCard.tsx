import { Text, View } from 'react-native';

type Props = {
  goalLabel: string;
  savedAmount: string;
  targetAmount: string;
  savedPercent: number;
  autoSaveAmount: string;
};

export function OaSavingsCard({
  goalLabel,
  savedAmount,
  targetAmount,
  savedPercent,
  autoSaveAmount,
}: Props) {
  const fillWidth = Math.min(Math.max(savedPercent, 2), 100);

  return (
    <View className="border border-[#e6e8ef] rounded-[14px] bg-white p-4">
      <View className="flex-row justify-between items-center">
        <Text className="text-[15px] font-semibold text-[#12172b]">Saving for {goalLabel || '[goal]'}</Text>
        <Text className="text-[12px] font-semibold text-[#1f8a5b]">
          {savedAmount} / {targetAmount}
        </Text>
      </View>
      <View className="h-[6px] rounded-full bg-[#e3e6ec] overflow-hidden mt-[10px]">
        <View className={`h-full rounded-full bg-[#1f8a5b] w-[${fillWidth}%]`} />
      </View>
      <Text className="text-[11px] text-[#6b7280] mt-2">
        {autoSaveAmount} set aside automatically every payday
      </Text>
    </View>
  );
}
