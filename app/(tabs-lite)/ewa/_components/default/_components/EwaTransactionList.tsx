import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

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
      return { label: 'Credited',  icon: 'checkmark-circle' as const, color: '#16a34a' };
    case 'FAILED':
      return { label: 'Failed',    icon: 'close-circle'     as const, color: '#dc2626' };
    case 'REJECTED':
      return { label: 'Rejected',  icon: 'close-circle'     as const, color: '#dc2626' };
    case 'CANCELLED':
    case 'CANCEL':
      return { label: 'Cancelled', icon: 'close-circle'     as const, color: '#64748b' };
    default:
      return { label: 'Pending',   icon: 'time'             as const, color: '#d97706' };
  }
}

export function EwaTransactionList({ transactions, visibleCount, onSelectTransaction }: Props) {
  const router = useRouter();
  const visible = transactions.slice(0, visibleCount);

  return (
    <View style={styles.card}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Recent activity</Text>
        <Pressable onPress={() => router.push('/(tabs-lite)/ewa/all-transactions' as any)} hitSlop={8}>
          <Text style={styles.viewAll}>View all</Text>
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
              style={[styles.row, !isLast && styles.rowBorder]}
              onPress={() => onSelectTransaction(item)}
            >
              {/* Icon */}
              <View style={styles.avatar}>
                <Ionicons
                  name="arrow-up"
                  size={16}
                  color="#1d4ed8"
                  style={{ transform: [{ rotate: '45deg' }] }}
                />
              </View>

              {/* Title + date */}
              <View style={styles.meta}>
                <Text style={styles.rowTitle} numberOfLines={1}>{title}</Text>
                <Text style={styles.rowDate} numberOfLines={1}>{item.appliedDate}</Text>
              </View>

              {/* Amount + status */}
              <View style={styles.right}>
                <Text style={styles.amount}>{item.amount}</Text>
                <View style={[styles.statusBadge, { backgroundColor: status.color + '18' }]}>
                  <Ionicons name={status.icon} size={11} color={status.color} />
                  <Text style={[styles.statusText, { color: status.color }]}>{status.label}</Text>
                </View>
              </View>
            </Pressable>
          );
        })
      ) : (
        <View style={styles.empty}>
          <Ionicons name="receipt-outline" size={30} color="#cbd5e1" />
          <Text style={styles.emptyText}>No withdrawal requests yet.</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 4,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  title: { fontSize: 15, fontWeight: '700', color: '#0f172a' },
  viewAll: { fontSize: 13, fontWeight: '600', color: '#1d4ed8' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 13,
  },
  rowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#eff6ff',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  meta: { flex: 1, marginRight: 8 },
  rowTitle: { fontSize: 14, fontWeight: '600', color: '#0f172a', marginBottom: 2 },
  rowDate: { fontSize: 12, color: '#64748b' },
  right: { alignItems: 'flex-end' },
  amount: { fontSize: 14, fontWeight: '700', color: '#0f172a', marginBottom: 2 },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 20,
  },
  statusText: { fontSize: 11, fontWeight: '600' },
  empty: { paddingVertical: 24, alignItems: 'center', gap: 8 },
  emptyText: { fontSize: 13, color: '#64748b' },
});
