import { StyleSheet, Text, View } from 'react-native';

export type DailyEarning = {
  label: string;
  amount: number;
  isToday?: boolean;
};

type Props = {
  earnings: DailyEarning[];
  rangeLabel: string;
  axisStart: string;
  axisMid: string;
};

export function GwEarningsChart({ earnings, rangeLabel, axisStart, axisMid }: Props) {
  const max = Math.max(...earnings.map((e) => e.amount), 1);

  return (
    <View style={styles.card}>
      {/* Header */}
      <View style={styles.head}>
        <Text style={styles.title}>Daily earnings</Text>
        <Text style={styles.range}>{rangeLabel}</Text>
      </View>

      {/* Bar chart */}
      <View style={styles.bars}>
        {earnings.map((item, i) => {
          const heightPct = (item.amount / max) * 100;
          return (
            <View key={i} style={styles.barWrap}>
              <View
                style={[
                  styles.bar,
                  { height: `${Math.max(heightPct, 6)}%` as any },
                  item.isToday && styles.barToday,
                ]}
              />
            </View>
          );
        })}
      </View>

      {/* Axis */}
      <View style={styles.axis}>
        <Text style={styles.axisText}>{axisStart}</Text>
        <Text style={styles.axisText}>{axisMid}</Text>
        <Text style={styles.axisText}>Today</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e7e7e7',
    borderRadius: 14,
    padding: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 3,
    elevation: 1,
  },
  head: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  title: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1a1a1a',
  },
  range: {
    fontSize: 11,
    color: '#7a7a7a',
  },
  bars: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 4,
    height: 110,
  },
  barWrap: {
    flex: 1,
    height: '100%',
    justifyContent: 'flex-end',
  },
  bar: {
    width: '100%',
    backgroundColor: '#8fd4b5',
    borderRadius: 3,
  },
  barToday: {
    backgroundColor: '#0f3d2e',
  },
  axis: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: '#e7e7e7',
    paddingTop: 6,
    marginTop: 6,
  },
  axisText: {
    fontSize: 10.5,
    color: '#7a7a7a',
  },
});
