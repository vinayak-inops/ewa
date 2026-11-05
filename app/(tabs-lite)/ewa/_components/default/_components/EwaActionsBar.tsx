import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

const ACTIONS = [
  { label: 'Attendance', icon: 'calendar-outline'    as const, route: '/(tabs-lite)/ewa/attendance'     },
  { label: 'Bank',       icon: 'business-outline'    as const, route: '/(tabs-lite)/ewa/bank-details'   },
  { label: 'Guide',      icon: 'help-circle-outline' as const, route: '/(tabs-lite)/ewa/claim-rules'    },
  { label: 'Payday',     icon: 'cash-outline'        as const, route: '/(tabs-lite)/ewa/payday-preview' },
];

export function EwaActionsBar() {
  const router = useRouter();

  return (
    <View style={styles.wrap}>
      {ACTIONS.map((a) => (
        <Pressable
          key={a.label}
          style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
          onPress={() => router.push(a.route as any)}
        >
          <View style={styles.iconWrap}>
            <Ionicons name={a.icon} size={20} color="#2563eb" />
          </View>
          <Text style={styles.label}>{a.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  card: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    paddingHorizontal: 6,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e3e8f0',
    borderRadius: 12,
    shadowColor: '#101828',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
    elevation: 2,
  },
  cardPressed: {
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 10,
    elevation: 4,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#eff6ff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: '#1e293b',
    textAlign: 'center',
  },
});
