import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import {
  isMongoIdOrUuid,
  normalizeWorkflowState,
  type WithdrawalTransaction,
} from '../_utils/ewa-formatters';

type Props = {
  transactions: WithdrawalTransaction[];
  visibleCount: number;
  onSelectTransaction: (item: WithdrawalTransaction) => void;
};

export function EwaTransactionList({ transactions, visibleCount, onSelectTransaction }: Props) {
  const router = useRouter();

  const getStatusInfo = (rawState?: unknown) => {
    const state = normalizeWorkflowState(rawState);
    switch (state) {
      case 'APPROVED':
      case 'SUCCESS':
      case 'COMPLETED':
        return {
          label: 'Successful',
          icon: 'checkmark-circle' as const,
          color: '#16a34a',
        };
      case 'FAILED':
        return {
          label: 'Failed',
          icon: 'close-circle' as const,
          color: '#dc2626',
        };
      case 'REJECTED':
        return {
          label: 'Rejected',
          icon: 'close-circle' as const,
          color: '#dc2626',
        };
      case 'CANCELLED':
      case 'CANCEL':
        return {
          label: 'Cancelled',
          icon: 'close-circle' as const,
          color: '#64748b',
        };
      case 'PENDING':
      case 'INITIATED':
      default:
        return {
          label: 'Pending',
          icon: 'time' as const,
          color: '#d97706',
        };
    }
  };

  return (
    <View style={styles.panel}>
      {/* ── PhonePe header ── */}
      <View style={styles.panelHead}>
        <View style={styles.panelTitleRow}>
          <Text style={styles.panelTitle}>Transactions</Text>
          <View style={styles.badgeWrap}>
            <Text style={styles.badgeCount}>{transactions.length}</Text>
          </View>
        </View>
        <Pressable onPress={() => router.push('../all-transactions')} hitSlop={8}>
          <View style={styles.viewAllBtn}>
            <Text style={styles.panelLink}>View All</Text>
            <Ionicons name="chevron-forward" size={14} color="#5f259f" />
          </View>
        </Pressable>
      </View>

      {/* ── Transaction rows ── */}
      {transactions.length > 0 ? (
        transactions.slice(0, visibleCount).map((item, index) => {
          const status = getStatusInfo(item.workflowState);
          const isLast = index === Math.min(visibleCount, transactions.length) - 1;
          const displayTitle = (!item.reference || isMongoIdOrUuid(item.reference))
            ? (item.reason?.trim() ? item.reason.trim() : 'Withdrawal to Bank')
            : item.reference;

          return (
            <Pressable
              key={item.id}
              style={[styles.txRow, !isLast && styles.txRowBorder]}
              onPress={() => onSelectTransaction(item)}>
              {/* PhonePe Debit avatar */}
              <View style={styles.avatar}>
                <Ionicons
                  name="arrow-up"
                  size={19}
                  color="#5f259f"
                  style={{ transform: [{ rotate: '45deg' }] }}
                />
              </View>

              {/* Title & Timestamp */}
              <View style={styles.txMeta}>
                <Text style={styles.txTitle} numberOfLines={1}>
                  {displayTitle}
                </Text>
                <Text style={styles.txDate} numberOfLines={1}>
                  {item.appliedDate}
                </Text>
              </View>

              {/* Amount & Status */}
              <View style={styles.txRight}>
                <Text style={styles.txAmount} numberOfLines={1}>
                  {item.amount}
                </Text>
                <View style={styles.statusRow}>
                  <Ionicons name={status.icon} size={12} color={status.color} />
                  <Text style={[styles.statusText, { color: status.color }]}>
                    {status.label}
                  </Text>
                </View>
              </View>
            </Pressable>
          );
        })
      ) : (
        <View style={styles.emptyWrap}>
          <Ionicons name="receipt-outline" size={32} color="#cbd5e1" />
          <Text style={styles.emptyStateText}>No withdrawal requests found.</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    backgroundColor: '#fff',
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 6,
    shadowColor: '#0f172a',
    shadowOpacity: 0.05,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
    borderWidth: 1,
    borderColor: '#f1f5f9',
  },
  panelHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f8fafc',
  },
  panelTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  panelTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0f172a',
    letterSpacing: -0.2,
  },
  badgeWrap: {
    backgroundColor: '#f1f5f9',
    borderRadius: 12,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  badgeCount: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748b',
  },
  viewAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  panelLink: {
    fontSize: 13,
    fontWeight: '600',
    color: '#5f259f',
  },
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 13,
  },
  txRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#f5f3ff',
    borderWidth: 1,
    borderColor: '#ede9fe',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  txMeta: {
    flex: 1,
    marginRight: 10,
    justifyContent: 'center',
  },
  txTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0f172a',
    letterSpacing: -0.2,
    marginBottom: 3,
  },
  txDate: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '400',
  },
  txRight: {
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  txAmount: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 3,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '600',
  },
  emptyWrap: {
    paddingVertical: 24,
    alignItems: 'center',
    gap: 8,
  },
  emptyStateText: {
    fontSize: 13,
    color: '#64748b',
    textAlign: 'center',
  },
});
