import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

type Props = {
  projectName: string;
  area: string;
  role: string;
  ratePerDay: string;
  availableBalance: string;
  payoutLabel: string;
  paddingTop: number;
  onTakeWage: () => void;
};

export function CwHero({
  projectName,
  area,
  role,
  ratePerDay,
  availableBalance,
  payoutLabel,
  paddingTop,
  onTakeWage,
}: Props) {
  return (
    <View style={[styles.hero, { paddingTop: paddingTop + 20 }]}>
      {/* Project row */}
      <View style={styles.project}>
        <View style={styles.projectIcon}>
          <Ionicons name="construct-outline" size={22} color="#2b1e15" />
        </View>
        <View style={styles.projectMeta}>
          <Text style={styles.projectName}>{projectName || '[Project name]'}</Text>
          <Text style={styles.projectSub}>
            {area || '[Area]'} · {role || 'Mason'} · {ratePerDay}/day
          </Text>
        </View>
      </View>

      {/* Balance */}
      <Text style={styles.availLabel}>Available to take now</Text>
      <Text style={styles.amount}>{availableBalance}</Text>
      <Text style={styles.payoutNote}>{payoutLabel}</Text>

      {/* CTA */}
      <Pressable style={styles.takeBtn} onPress={onTakeWage} android_ripple={{ color: '#e98a00' }}>
        <Text style={styles.takeBtnText}>Take today's wage</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    backgroundColor: '#3b2a1e',
    paddingHorizontal: 16,
    paddingBottom: 22,
    borderBottomLeftRadius: 22,
    borderBottomRightRadius: 22,
  },
  project: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 16,
  },
  projectIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#f59e0b',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  projectMeta: {
    flex: 1,
  },
  projectName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#fff',
  },
  projectSub: {
    fontSize: 12,
    color: '#c9bcb0',
    marginTop: 2,
  },
  availLabel: {
    fontSize: 13,
    color: '#d8ccc1',
    marginBottom: 4,
  },
  amount: {
    fontSize: 38,
    fontWeight: '800',
    color: '#fff',
    letterSpacing: -0.5,
    lineHeight: 44,
  },
  payoutNote: {
    fontSize: 12,
    fontWeight: '600',
    color: '#f59e0b',
    marginTop: 2,
    marginBottom: 16,
  },
  takeBtn: {
    width: '100%',
    backgroundColor: '#f59e0b',
    borderRadius: 12,
    paddingVertical: 15,
    alignItems: 'center',
  },
  takeBtnText: {
    color: '#2b1e15',
    fontSize: 16,
    fontWeight: '700',
  },
});
