import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

const LINKS = [
  { label: 'Payslips',    icon: 'document-text-outline' as const, route: '/(tabs-lite)/ewa/claim-rules'     },
  { label: 'Leave',       icon: 'calendar-outline'      as const, route: '/(tabs-lite)/ewa/attendance'      },
  { label: 'Attendance',  icon: 'time-outline'          as const, route: '/(tabs-lite)/ewa/attendance'      },
  { label: 'Pay bills',   icon: 'home-outline'          as const, route: '/(tabs-lite)/ewa/bank-details'    },
];

export function OaQuickLinks() {
  const router = useRouter();

  return (
    <View style={styles.grid}>
      {LINKS.map((link) => (
        <Pressable
          key={link.label}
          style={styles.item}
          onPress={() => router.push(link.route as any)}
          android_ripple={{ color: '#eef0f8' }}
        >
          <Ionicons name={link.icon} size={20} color="#1b2559" />
          <Text style={styles.label}>{link.label}</Text>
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
  item: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#e6e8ef',
    borderRadius: 12,
    backgroundColor: '#f9fafc',
    paddingVertical: 12,
    paddingHorizontal: 4,
    alignItems: 'center',
    gap: 6,
  },
  label: {
    fontSize: 11,
    fontWeight: '500',
    color: '#1b2559',
    textAlign: 'center',
  },
});
