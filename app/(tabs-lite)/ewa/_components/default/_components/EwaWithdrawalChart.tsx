import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

import { normalizeWorkflowState, type WithdrawalTransaction } from '../_utils/ewa-formatters';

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
    <View style={styles.card}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>This pay cycle</Text>
        <Text style={styles.cycle}>{cycleLabel}</Text>
      </View>

      {/* Stats row */}
      <View style={styles.statsRow}>
        <View style={styles.stat}>
          <Text style={styles.statLabel}>Withdrawn</Text>
          <Text style={styles.statValue}>{takenBalance}</Text>
        </View>
        <View style={styles.divider} />
        <View style={styles.stat}>
          <Text style={styles.statLabel}>Requests</Text>
          <Text style={styles.statValue}>{requestCount}</Text>
        </View>
        <View style={styles.divider} />
        <View style={styles.stat}>
          <Text style={styles.statLabel}>Recovered on</Text>
          <Text style={styles.statValue}>[Payday]</Text>
        </View>
      </View>

      {/* Info box */}
      <View style={styles.infoBox}>
        <Ionicons name="information-circle-outline" size={16} color="#1d4ed8" style={{ marginTop: 1 }} />
        <Text style={styles.infoText}>
          You can take up to 40% of the salary you've earned so far. Your limit grows with every day you're marked present.
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    gap: 14,
    marginBottom: 12,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: { fontSize: 15, fontWeight: '700', color: '#0f172a' },
  cycle: { fontSize: 13, color: '#64748b', fontWeight: '500' },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  stat: { flex: 1, alignItems: 'center', gap: 4 },
  statLabel: { fontSize: 12, color: '#64748b', fontWeight: '500' },
  statValue: { fontSize: 16, fontWeight: '700', color: '#0f172a' },
  divider: { width: 1, height: 36, backgroundColor: '#e2e8f0' },
  infoBox: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: '#eff6ff',
    borderRadius: 10,
    padding: 10,
    alignItems: 'flex-start',
  },
  infoText: {
    flex: 1,
    fontSize: 12,
    color: '#1e40af',
    lineHeight: 17,
  },
});
