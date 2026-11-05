import { Pressable, StyleSheet, Text, View } from 'react-native';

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
  const fillWidth = `${Math.min(Math.max(usedPercent, 2), 100)}%` as any;

  return (
    <View style={styles.card}>
      {/* Top row */}
      <View style={styles.topRow}>
        <View>
          <Text style={styles.label}>Available from your salary</Text>
          <Text style={styles.amount}>{availableBalance}</Text>
        </View>
        <View style={styles.pill}>
          <Text style={styles.pillText}>Paid {paydayLabel}</Text>
        </View>
      </View>

      {/* Progress track */}
      <View style={styles.track}>
        <View style={[styles.trackFill, { width: fillWidth }]} />
      </View>
      <Text style={styles.hint}>
        {usedAmount} of {totalAmount} used this month
      </Text>

      {/* Action buttons */}
      <View style={styles.actions}>
        <Pressable style={[styles.btn, styles.btnPrimary]} onPress={onWithdraw} android_ripple={{ color: '#2d3f8a' }}>
          <Text style={styles.btnPrimaryText}>Withdraw</Text>
        </Pressable>
        <Pressable style={[styles.btn, styles.btnOutline]} onPress={onPaydayPreview} android_ripple={{ color: '#eef0f8' }}>
          <Text style={styles.btnOutlineText}>Payday preview</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderColor: '#e6e8ef',
    borderRadius: 14,
    backgroundColor: '#fff',
    padding: 16,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  label: {
    fontSize: 12,
    color: '#6b7280',
  },
  amount: {
    fontSize: 34,
    fontWeight: '700',
    color: '#12172b',
    letterSpacing: -0.5,
    marginTop: 2,
  },
  pill: {
    backgroundColor: '#f1f2f6',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  pillText: {
    fontSize: 11,
    color: '#6b7280',
    whiteSpace: 'nowrap' as any,
  },
  track: {
    height: 6,
    borderRadius: 99,
    backgroundColor: '#e3e6ec',
    overflow: 'hidden',
    marginTop: 10,
  },
  trackFill: {
    height: '100%',
    borderRadius: 99,
    backgroundColor: '#1b2559',
  },
  hint: {
    fontSize: 11,
    color: '#6b7280',
    marginTop: 8,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  btn: {
    flex: 1,
    borderRadius: 10,
    paddingVertical: 13,
    paddingHorizontal: 10,
    alignItems: 'center',
  },
  btnPrimary: {
    backgroundColor: '#1b2559',
  },
  btnPrimaryText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
  },
  btnOutline: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e6e8ef',
  },
  btnOutlineText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1b2559',
  },
});
