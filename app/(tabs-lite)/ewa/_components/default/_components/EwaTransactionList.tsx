import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import {
  isMongoIdOrUuid,
  normalizeWorkflowState,
  type WithdrawalTransaction,
} from '../../../_utils/ewa-formatters';

type Props = {
  transactions: WithdrawalTransaction[];
  visibleCount: number;
  onSelectTransaction: (item: WithdrawalTransaction) => void;
};

function getStatusInfo(rawState?: unknown) {
  const state = normalizeWorkflowState(rawState);
  switch (state) {
    case 'APPROVED':
    case 'SUCCESS':
    case 'COMPLETED':
      return { label: 'Credited',  icon: 'checkmark-circle' as const, color: '#16a34a', bgClass: 'bg-[#16a34a18]', textClass: 'text-[#16a34a]' };
    case 'FAILED':
      return { label: 'Failed',    icon: 'close-circle'     as const, color: '#dc2626', bgClass: 'bg-[#dc262618]', textClass: 'text-[#dc2626]' };
    case 'REJECTED':
      return { label: 'Rejected',  icon: 'close-circle'     as const, color: '#dc2626', bgClass: 'bg-[#dc262618]', textClass: 'text-[#dc2626]' };
    case 'CANCELLED':
    case 'CANCEL':
      return { label: 'Cancelled', icon: 'close-circle'     as const, color: '#64748b', bgClass: 'bg-[#64748b18]', textClass: 'text-[#64748b]' };
    default:
      return { label: 'Pending',   icon: 'time'             as const, color: '#d97706', bgClass: 'bg-[#d9770618]', textClass: 'text-[#d97706]' };
  }
}

export function EwaTransactionList({ transactions, visibleCount, onSelectTransaction }: Props) {
  const router = useRouter();
  const visible = transactions.slice(0, visibleCount);

  return (
    <View className="bg-white rounded-2xl px-4 pt-4 pb-1">
      {/* Header */}
      <View className="flex-row justify-between items-center mb-1">
        <Text className="text-[15px] font-bold text-[#0f172a]">Recent activity</Text>
        <Pressable onPress={() => router.push('/(tabs-lite)/ewa/all-transactions' as any)} hitSlop={8}>
          <Text className="text-[13px] font-semibold text-[#1d4ed8]">View all</Text>
        </Pressable>
      </View>

      {visible.length > 0 ? (
        visible.map((item, index) => {
          const status = getStatusInfo(item.workflowState);
          const isLast = index === visible.length - 1;
          const title = (!item.reference || isMongoIdOrUuid(item.reference))
            ? (item.reason?.trim() || 'Withdrawal to bank')
            : item.reference;

          return (
            <Pressable
              key={item.id}
              onPress={() => onSelectTransaction(item)}
              className={`flex-row items-center py-[13px] ${!isLast ? 'border-b border-[#f1f5f9]' : ''}`}
            >
              {/* Icon */}
              <View className="w-[38px] h-[38px] rounded-[10px] bg-[#eff6ff] items-center justify-center mr-3">
                <View className="rotate-45">
                  <Ionicons name="arrow-up" size={16} color="#1d4ed8" />
                </View>
              </View>

              {/* Title + date */}
              <View className="flex-1 mr-2">
                <Text className="text-[14px] font-semibold text-[#0f172a] mb-[2px]" numberOfLines={1}>{title}</Text>
                <Text className="text-[12px] text-[#64748b]" numberOfLines={1}>{item.appliedDate}</Text>
              </View>

              {/* Amount + status */}
              <View className="items-end">
                <Text className="text-[14px] font-bold text-[#0f172a] mb-[2px]">{item.amount}</Text>
                <View className={`flex-row items-center gap-[3px] px-[7px] py-[3px] rounded-[20px] ${status.bgClass}`}>
                  <Ionicons name={status.icon} size={11} color={status.color} />
                  <Text className={`text-[11px] font-semibold ${status.textClass}`}>{status.label}</Text>
                </View>
              </View>
            </Pressable>
          );
        })
      ) : (
        <View className="py-6 items-center gap-2">
          <Ionicons name="receipt-outline" size={30} color="#cbd5e1" />
          <Text className="text-[13px] text-[#64748b]">No withdrawal requests yet.</Text>
        </View>
      )}
    </View>
  );
}
