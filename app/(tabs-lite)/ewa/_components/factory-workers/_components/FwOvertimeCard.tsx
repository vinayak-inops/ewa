import { StyleSheet, Text, View } from 'react-native';

type Props = {
  approvedHours: number;
  pendingHours: number;
};

export function FwOvertimeCard({ approvedHours, pendingHours }: Props) {
  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <Text style={styles.title}>Overtime this month</Text>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{pendingHours} hrs pending</Text>
        </View>
      </View>
      <Text style={styles.body}>
        <Text style={styles.bold}>{approvedHours} hours</Text> approved and added to your limit.{' '}
        Pending hours count once your supervisor approves them.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e6e8ee',
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
    gap: 8,
  },
  head: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
    color: '#141a2b',
  },
  badge: {
    backgroundColor: '#fff4e0',
    borderWidth: 1,
    borderColor: '#f7d79a',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#b26a00',
  },
  body: {
    fontSize: 13,
    color: '#6b7280',
    lineHeight: 19,
  },
  bold: {
    fontWeight: '700',
    color: '#141a2b',
  },
});
