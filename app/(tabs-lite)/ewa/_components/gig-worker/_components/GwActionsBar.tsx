import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

const ACTIONS = [
  { label: 'Payout preview', icon: 'card-outline'          as const, route: '/(tabs-lite)/ewa/payday-preview' },
  { label: 'Order history',  icon: 'document-text-outline' as const, route: '/(tabs-lite)/ewa/all-transactions' },
  { label: 'Fuel & recharge',icon: 'flash-outline'         as const, route: '/(tabs-lite)/ewa/bank-details'    },
];

export function GwActionsBar() {
  const router = useRouter();

  return (
    <View style={styles.grid}>
      {ACTIONS.map((a) => (
        <Pressable
          key={a.label}
          style={styles.action}
          onPress={() => router.push(a.route as any)}
          android_ripple={{ color: '#f8faf9' }}
        >
          <Ionicons name={a.icon} size={20} color="#1b5e46" />
          <Text style={styles.label}>{a.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    gap: 8,
  },
  action: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#e7e7e7',
    borderRadius: 12,
    backgroundColor: '#fff',
    paddingVertical: 12,
    paddingHorizontal: 6,
    alignItems: 'center',
    gap: 6,
  },
  label: {
    fontSize: 11,
    fontWeight: '600',
    color: '#1a1a1a',
    textAlign: 'center',
  },
});
