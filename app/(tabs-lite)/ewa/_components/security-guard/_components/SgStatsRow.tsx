import { Pressable, Text, View } from 'react-native';

type Props = {
  overtimeHours: number;
  overtimeAdded: string;
  paydayLabel: string;
  inHandAmount: string;
  onBreakdown?: () => void;
};

export function SgStatsRow({
  overtimeHours,
  overtimeAdded,
  paydayLabel,
  inHandAmount,
  onBreakdown,
}: Props) {
  return (
    <View className="flex-row gap-[10px]">
      {/* Overtime card */}
      <View className="flex-1 bg-[#12183A] border border-[#232B55] rounded-[14px] p-[14px]">
        <Text className="text-[12px] text-[#8C93B8]">Overtime this month</Text>
        <Text className="text-[22px] font-extrabold text-white mt-1 mb-1">{overtimeHours} hrs</Text>
        <Text className="text-[12px] font-medium text-[#3DD68C]">{overtimeAdded} added to limit</Text>
      </View>

      {/* In-hand card */}
      <View className="flex-1 bg-[#12183A] border border-[#232B55] rounded-[14px] p-[14px]">
        <Text className="text-[12px] text-[#8C93B8]">In hand on {paydayLabel}</Text>
        <Text className="text-[22px] font-extrabold text-white mt-1 mb-1">{inHandAmount}</Text>
        <Pressable hitSlop={8} onPress={onBreakdown}>
          <Text className="text-[12px] font-semibold text-[#F7B544]">See breakdown</Text>
        </Pressable>
      </View>
    </View>
  );
}
