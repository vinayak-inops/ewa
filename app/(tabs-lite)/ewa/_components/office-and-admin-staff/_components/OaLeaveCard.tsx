import { Pressable, StyleSheet, Text, View } from 'react-native';

type Props = {
  leaveDays: number;
  onApply?: () => void;
};

export function OaLeaveCard({ leaveDays, onApply }: Props) {
  return (
    <View style={styles.card}>
      <View>
        <Text style={styles.label}>Leave balance</Text>
        <Text style={styles.value}>{leaveDays} days</Text>
      </View>
      <Pressable style={styles.applyBtn} onPress={onApply} android_ripple={{ color: '#eef0f8' }}>
        <Text style={styles.applyText}>Apply</Text>
      </Pressable>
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
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  label: {
    fontSize: 12,
    color: '#6b7280',
  },
  value: {
    fontSize: 18,
    fontWeight: '700',
    color: '#12172b',
    marginTop: 2,
  },
  applyBtn: {
    borderWidth: 1,
    borderColor: '#e6e8ef',
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 16,
    backgroundColor: '#fff',
  },
  applyText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#1b2559',
  },
});
