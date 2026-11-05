import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

const ACTIONS = [
  { label: 'Payday',     icon: 'card-outline'          as const, route: '/(tabs-lite)/ewa/payday-preview' },
  { label: 'Attendance', icon: 'calendar-outline'      as const, route: '/(tabs-lite)/ewa/attendance'     },
  { label: 'Payslip',    icon: 'document-text-outline' as const, route: '/(tabs-lite)/ewa/claim-rules'    },
  { label: 'Canteen',    icon: 'restaurant-outline'    as const, route: '/(tabs-lite)/ewa/bank-details'   },
];

export function FwActionsBar() {
  const router = useRouter();

  return (
    <View style={styles.grid}>
      {ACTIONS.map((a) => (
        <Pressable key={a.label} style={styles.item} onPress={() => router.push(a.route as any)}>
          <Ionicons name={a.icon} size={22} color="#1a2a5c" />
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
    marginBottom: 12,
  },
  item: {
    flex: 1,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e6e8ee',
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 4,
    alignItems: 'center',
    gap: 6,
  },
  label: {
    fontSize: 12,
    fontWeight: '500',
    color: '#141a2b',
    textAlign: 'center',
  },
});
