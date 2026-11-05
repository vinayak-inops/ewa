import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

const TILES = [
  { label: 'My days',    icon: 'calendar-outline'      as const, route: '/(tabs-lite)/ewa/attendance'     },
  { label: 'My salary',  icon: 'card-outline'          as const, route: '/(tabs-lite)/ewa/payday-preview' },
  { label: 'Call help',  icon: 'call-outline'          as const, route: '/(tabs-lite)/ewa/claim-rules'    },
  { label: 'Send home',  icon: 'home-outline'          as const, route: '/(tabs-lite)/ewa/bank-details'   },
];

export function HkNavGrid() {
  const router = useRouter();

  return (
    <View style={styles.grid}>
      {TILES.map((tile) => (
        <Pressable
          key={tile.label}
          style={styles.tile}
          onPress={() => router.push(tile.route as any)}
          android_ripple={{ color: '#faf8f5' }}
        >
          <Ionicons name={tile.icon} size={26} color="#4a2a9a" />
          <Text style={styles.label}>{tile.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  tile: {
    width: '47.5%',
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#ece7df',
    borderRadius: 14,
    paddingVertical: 20,
    paddingHorizontal: 8,
    alignItems: 'center',
    gap: 10,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#1d1b2e',
    textAlign: 'center',
  },
});
