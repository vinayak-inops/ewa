import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

type Props = {
  availableBalance: string;
  limitBalance: string;
  takenBalance: string;
  limitAmount: number;
  takenAmount: number;
  onWithdraw: () => void;
};

export function EwaHeroCard({
  availableBalance,
  limitBalance,
  takenBalance,
  limitAmount,
  takenAmount,
  onWithdraw,
}: Props) {
  const progressPercent = limitAmount > 0 ? Math.min((takenAmount / limitAmount) * 100, 100) : 0;
  const updatedTime = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });

  return (
    <View style={styles.card}>
      {/* Available to withdraw */}
      <Text style={styles.availLabel}>Available to withdraw</Text>
      <Text style={styles.amount}>{availableBalance}</Text>
      <Text style={styles.updatedText}>
        Updated today, {updatedTime} · based on your attendance
      </Text>

      {/* Progress bar */}
      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { width: `${progressPercent}%` as any }]} />
      </View>

      {/* Withdrawn + Cycle limit row */}
      <View style={styles.statsRow}>
        <View style={styles.statsLeft}>
          <View style={styles.dot} />
          <Text style={styles.statsText}>{takenBalance} withdrawn</Text>
        </View>
        <Text style={styles.statsText}>Cycle limit {limitBalance}</Text>
      </View>

      {/* Withdraw button */}
      <Pressable style={styles.withdrawBtn} onPress={onWithdraw} android_ripple={{ color: '#e2e8f0' }}>
        <Ionicons name="arrow-down-circle-outline" size={18} color="#0f172a" />
        <Text style={styles.withdrawBtnText}>Withdraw to bank</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    paddingHorizontal: 4,
    paddingBottom: 4,
  },
  availLabel: {
    color: '#c8ddf0',
    fontSize: 13,
    fontWeight: '500',
    marginBottom: 4,
  },
  amount: {
    color: '#fff',
    fontSize: 42,
    fontWeight: '800',
    letterSpacing: -1,
    marginBottom: 6,
  },
  updatedText: {
    color: '#b8d0e8',
    fontSize: 11,
    marginBottom: 16,
  },
  progressTrack: {
    height: 4,
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: 2,
    overflow: 'hidden',
    marginBottom: 8,
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#f59e0b',
    borderRadius: 2,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  statsLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#f59e0b',
  },
  statsText: {
    color: '#c8ddf0',
    fontSize: 12,
    fontWeight: '500',
  },
  withdrawBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#fff',
    borderRadius: 14,
    paddingVertical: 14,
    marginHorizontal: 4,
    marginBottom: 8,
  },
  withdrawBtnText: {
    color: '#0f172a',
    fontSize: 15,
    fontWeight: '700',
  },
});
