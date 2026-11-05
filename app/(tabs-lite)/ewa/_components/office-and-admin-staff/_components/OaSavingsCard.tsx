import { StyleSheet, Text, View } from 'react-native';

type Props = {
  goalLabel: string;
  savedAmount: string;
  targetAmount: string;
  savedPercent: number;
  autoSaveAmount: string;
};

export function OaSavingsCard({
  goalLabel,
  savedAmount,
  targetAmount,
  savedPercent,
  autoSaveAmount,
}: Props) {
  const fillWidth = `${Math.min(Math.max(savedPercent, 2), 100)}%` as any;

  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <Text style={styles.title}>Saving for {goalLabel || '[goal]'}</Text>
        <Text style={styles.figure}>
          {savedAmount} / {targetAmount}
        </Text>
      </View>
      <View style={styles.track}>
        <View style={[styles.trackFill, { width: fillWidth }]} />
      </View>
      <Text style={styles.hint}>
        {autoSaveAmount} set aside automatically every payday
      </Text>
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
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: {
    fontSize: 15,
    fontWeight: '600',
    color: '#12172b',
  },
  figure: {
    fontSize: 12,
    fontWeight: '600',
    color: '#1f8a5b',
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
    backgroundColor: '#1f8a5b',
  },
  hint: {
    fontSize: 11,
    color: '#6b7280',
    marginTop: 8,
  },
});
