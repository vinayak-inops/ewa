import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

type Props = {
  employeeName: string;
  availableBalance: string;
  limitBalance: string;
  takenBalance: string;
  limitAmount: number;
  takenAmount: number;
  presentDays: number;
  totalDays: number;
  shiftLabel: string;
  shiftTime: string;
  punchInTime: string;
  gateLabel: string;
  paddingTop: number;
  onWithdraw: () => void;
};

export function FwHeroSection({
  employeeName,
  availableBalance,
  limitAmount,
  takenAmount,
  presentDays,
  totalDays,
  shiftLabel,
  shiftTime,
  punchInTime,
  gateLabel,
  paddingTop,
  onWithdraw,
}: Props) {
  const progressPercent = limitAmount > 0 ? Math.min((takenAmount / limitAmount) * 100, 100) : 0;

  return (
    <View style={[styles.hero, { paddingTop: paddingTop + 20 }]}>
      {/* Greeting row */}
      <View style={styles.greetRow}>
        <Text style={styles.greetText}>Namaste, {employeeName || '[Name]'}</Text>
        <View style={styles.greetIcons}>
          <Pressable style={styles.iconBtn} hitSlop={6}>
            <Ionicons name="language-outline" size={16} color="#fff" />
          </Pressable>
          <Pressable style={styles.iconBtn} hitSlop={6}>
            <Ionicons name="notifications-outline" size={16} color="#fff" />
          </Pressable>
        </View>
      </View>

      {/* Shift card */}
      <View style={styles.shiftCard}>
        <View style={styles.shiftTitleRow}>
          <View style={styles.greenDot} />
          <Text style={styles.shiftTitleText}>{shiftLabel} · {shiftTime}</Text>
        </View>
        <Text style={styles.shiftSub}>
          Punched in {punchInTime} at {gateLabel} · counted today
        </Text>
      </View>

      {/* Balance */}
      <Text style={styles.availLabel}>Available to withdraw</Text>
      <Text style={styles.amount}>{availableBalance}</Text>

      {/* Progress bar */}
      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { width: `${progressPercent}%` as any }]} />
      </View>
      <Text style={styles.daysText}>
        {presentDays} of {totalDays} working days counted this month
      </Text>

      {/* Withdraw button */}
      <Pressable style={styles.withdrawBtn} onPress={onWithdraw} android_ripple={{ color: '#e2e8f0' }}>
        <Text style={styles.withdrawBtnText}>Withdraw to bank</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    backgroundColor: '#1a2a5c',
    paddingHorizontal: 16,
    paddingBottom: 18,
    borderBottomLeftRadius: 22,
    borderBottomRightRadius: 22,
  },
  greetRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  greetText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '700',
  },
  greetIcons: {
    flexDirection: 'row',
    gap: 8,
  },
  iconBtn: {
    height: 32,
    minWidth: 32,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shiftCard: {
    backgroundColor: '#24366e',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 16,
    gap: 3,
  },
  shiftTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  greenDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#22c55e',
    shadowColor: '#22c55e',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 4,
  },
  shiftTitleText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  shiftSub: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 12,
    paddingLeft: 16,
  },
  availLabel: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: 13,
    marginTop: 0,
    marginBottom: 2,
  },
  amount: {
    color: '#fff',
    fontSize: 36,
    fontWeight: '800',
    letterSpacing: -0.5,
    marginBottom: 10,
  },
  progressTrack: {
    height: 6,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderRadius: 999,
    overflow: 'hidden',
    marginBottom: 6,
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#f5a524',
    borderRadius: 999,
  },
  daysText: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 12,
    marginBottom: 14,
  },
  withdrawBtn: {
    width: '100%',
    backgroundColor: '#fff',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  withdrawBtnText: {
    color: '#1a2a5c',
    fontSize: 15,
    fontWeight: '600',
  },
});
