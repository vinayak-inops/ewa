import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

type Props = {
  cycleLabel: string;
  nextPayoutLabel: string;
  availableBalance: string;
  earnedBalance: string;
  todayAmount: string;
  todayOrders: number;
  paddingTop: number;
  onWithdraw: () => void;
};

export function GwHero({
  cycleLabel,
  nextPayoutLabel,
  availableBalance,
  earnedBalance,
  todayAmount,
  todayOrders,
  paddingTop,
  onWithdraw,
}: Props) {
  return (
    <View style={[styles.hero, { paddingTop: paddingTop + 18 }]}>
      {/* Top row */}
      <View style={styles.topRow}>
        <View>
          <Text style={styles.cycle}>{cycleLabel}</Text>
          <Text style={styles.nextPayout}>{nextPayoutLabel}</Text>
        </View>
        <Pressable style={styles.bell} hitSlop={8}>
          <Ionicons name="notifications-outline" size={18} color="#fff" />
        </Pressable>
      </View>

      {/* Amounts row */}
      <View style={styles.amounts}>
        <View>
          <Text style={styles.amountLabel}>Available now</Text>
          <Text style={styles.amountBig}>{availableBalance}</Text>
        </View>
        <View>
          <Text style={styles.amountLabel}>Earned this cycle</Text>
          <Text style={styles.amountSmall}>{earnedBalance}</Text>
        </View>
      </View>

      {/* Today pill */}
      <View style={styles.pill}>
        <Ionicons name="trending-up-outline" size={16} color="#9edcc0" />
        <Text style={styles.pillText}>
          <Text style={styles.pillGreen}>{todayAmount}</Text>
          {' '}from{' '}
          <Text style={styles.pillGreen}>{todayOrders}</Text>
          {' '}orders today · updates after each order
        </Text>
      </View>

      {/* UPI button */}
      <Pressable style={styles.upiBtn} onPress={onWithdraw} android_ripple={{ color: '#d6f5e6' }}>
        <Text style={styles.upiBtnText}>Get it on UPI now</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    backgroundColor: '#14503c',
    paddingHorizontal: 16,
    paddingBottom: 16,
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  cycle: {
    fontSize: 12,
    color: '#9edcc0',
    fontWeight: '500',
  },
  nextPayout: {
    fontSize: 18,
    fontWeight: '700',
    color: '#fff',
    marginTop: 2,
  },
  bell: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  amounts: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 14,
  },
  amountLabel: {
    fontSize: 12,
    color: '#9edcc0',
    marginBottom: 4,
  },
  amountBig: {
    fontSize: 30,
    fontWeight: '800',
    color: '#fff',
    lineHeight: 33,
  },
  amountSmall: {
    fontSize: 17,
    fontWeight: '700',
    color: '#fff',
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginBottom: 14,
  },
  pillText: {
    flex: 1,
    fontSize: 11.5,
    color: '#e6f6ee',
    lineHeight: 16,
  },
  pillGreen: {
    color: '#9edcc0',
    fontWeight: '600',
  },
  upiBtn: {
    width: '100%',
    backgroundColor: '#fff',
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
  },
  upiBtnText: {
    color: '#0f3d2e',
    fontSize: 14,
    fontWeight: '700',
  },
});
