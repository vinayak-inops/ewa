import { Pressable, StyleSheet, Text, View } from 'react-native';

type Props = {
  overtimeHours: number;
  overtimeAdded: string;
  paydayLabel: string;
  inHandAmount: string;
  onBreakdown?: () => void;
};

export function SgStatsRow({
  overtimeHours,
  overtimeAdded,
  paydayLabel,
  inHandAmount,
  onBreakdown,
}: Props) {
  return (
    <View style={styles.row}>
      {/* Overtime card */}
      <View style={[styles.card, styles.statCard]}>
        <Text style={styles.label}>Overtime this month</Text>
        <Text style={styles.value}>{overtimeHours} hrs</Text>
        <Text style={[styles.note, styles.green]}>{overtimeAdded} added to limit</Text>
      </View>

      {/* In-hand card */}
      <View style={[styles.card, styles.statCard]}>
        <Text style={styles.label}>In hand on {paydayLabel}</Text>
        <Text style={styles.value}>{inHandAmount}</Text>
        <Pressable hitSlop={8} onPress={onBreakdown}>
          <Text style={[styles.note, styles.accent]}>See breakdown</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: 10,
  },
  card: {
    backgroundColor: '#12183A',
    borderWidth: 1,
    borderColor: '#232B55',
    borderRadius: 14,
    padding: 14,
  },
  statCard: {
    flex: 1,
    gap: 0,
  },
  label: {
    fontSize: 12,
    color: '#8C93B8',
  },
  value: {
    fontSize: 22,
    fontWeight: '800',
    color: '#fff',
    marginTop: 4,
    marginBottom: 4,
  },
  note: {
    fontSize: 12,
    fontWeight: '500',
  },
  green: {
    color: '#3DD68C',
  },
  accent: {
    color: '#F7B544',
    fontWeight: '600',
  },
});
