import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

type Props = {
  onPress?: () => void;
};

export function OaInsuranceCard({ onPress }: Props) {
  return (
    <Pressable style={styles.card} onPress={onPress} android_ripple={{ color: '#c6eade' }}>
      <View style={styles.icon}>
        <Ionicons name="shield-checkmark-outline" size={18} color="#2e7d6b" />
      </View>
      <View style={styles.meta}>
        <Text style={styles.title}>Family health insurance</Text>
        <Text style={styles.sub}>Top up your company cover</Text>
      </View>
      <Ionicons name="chevron-forward" size={16} color="#6b7280" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#e3f4ef',
    borderRadius: 14,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  icon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.7)',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  meta: {
    flex: 1,
  },
  title: {
    fontSize: 14,
    fontWeight: '600',
    color: '#12172b',
  },
  sub: {
    fontSize: 12,
    color: '#6b7280',
    marginTop: 2,
  },
});
