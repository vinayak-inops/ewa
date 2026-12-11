import { Ionicons } from '@expo/vector-icons';
import { Text, View } from 'react-native';

import { type WithdrawalTransaction } from '../../../_utils/ewa-formatters';

type Props = {
  transactions: WithdrawalTransaction[];
  takenBalance: string;
  onSelectTransaction: (item: WithdrawalTransaction) => void;
};

export function EwaWithdrawalChart({ transactions, takenBalance }: Props) {
  const now = new Date();
  const cycleLabel = now.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });

  const thisMonthRequests = transactions.filter((item) => {
    const d = new Date(item.createdAt);
    return (
      !Number.isNaN(d.getTime()) &&
      d.getMonth() === now.getMonth() &&
      d.getFullYear() === now.getFullYear()
    );
  });

  const requestCount = thisMonthRequests.length;

  return (
    <View className="bg-white rounded-2xl p-4 gap-[14px] mb-3">
      {/* Header */}
      <View className="flex-row justify-between items-center">
        <Text className="text-[15px] font-bold text-[#0f172a]">This pay cycle</Text>
        <Text className="text-[13px] text-[#64748b] font-medium">{cycleLabel}</Text>
      </View>

      {/* Stats row */}
      <View className="flex-row items-center">
        <View className="flex-1 items-center gap-1">
          <Text className="text-[12px] text-[#64748b] font-medium">Withdrawn</Text>
          <Text className="text-[16px] font-bold text-[#0f172a]">{takenBalance}</Text>
        </View>
        <View className="w-px h-9 bg-[#e2e8f0]" />
        <View className="flex-1 items-center gap-1">
          <Text className="text-[12px] text-[#64748b] font-medium">Requests</Text>
          <Text className="text-[16px] font-bold text-[#0f172a]">{requestCount}</Text>
        </View>
        <View className="w-px h-9 bg-[#e2e8f0]" />
        <View className="flex-1 items-center gap-1">
          <Text className="text-[12px] text-[#64748b] font-medium">Recovered on</Text>
          <Text className="text-[16px] font-bold text-[#0f172a]">[Payday]</Text>
        </View>
      </View>

      {/* Info box */}
      <View className="flex-row gap-2 bg-[#eff6ff] rounded-[10px] p-[10px] items-start">
        <View className="mt-[1px]">
          <Ionicons name="information-circle-outline" size={16} color="#1d4ed8" />
        </View>
        <Text className="flex-1 text-[12px] text-[#1e40af] leading-[17px]">
          You can take up to 40% of the salary you've earned so far. Your limit grows with every day you're marked present.
        </Text>
      </View>
    </View>
  );
}
