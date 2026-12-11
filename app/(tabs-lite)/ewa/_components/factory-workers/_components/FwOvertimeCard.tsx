import { Text, View } from 'react-native';

type Props = {
  approvedHours: number;
  pendingHours: number;
};

export function FwOvertimeCard({ approvedHours, pendingHours }: Props) {
  return (
    <View className="bg-white border border-[#e6e8ee] rounded-[14px] p-[14px] mb-3 gap-2">
      <View className="flex-row justify-between items-center gap-2">
        <Text className="text-[15px] font-bold text-[#141a2b]">Overtime this month</Text>
        <View className="bg-[#fff4e0] border border-[#f7d79a] rounded-[6px] px-2 py-[3px]">
          <Text className="text-[11px] font-semibold text-[#b26a00]">{pendingHours} hrs pending</Text>
        </View>
      </View>
      <Text className="text-[13px] text-[#6b7280] leading-[19px]">
        <Text className="font-bold text-[#141a2b]">{approvedHours} hours</Text> approved and added to your limit.{' '}
        Pending hours count once your supervisor approves them.
      </Text>
    </View>
  );
}
