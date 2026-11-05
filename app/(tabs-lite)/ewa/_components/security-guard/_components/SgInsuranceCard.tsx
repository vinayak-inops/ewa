import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

type Props = {
  premium: string;
  onPress?: () => void;
};

export function SgInsuranceCard({ premium, onPress }: Props) {
  return (
    <Pressable style={styles.card} onPress={onPress} android_ripple={{ color: '#1B2350' }}>
      <View style={styles.iconBox}>
        <Ionicons name="shield-outline" size={18} color="#F7B544" />
      </View>
      <View style={styles.text}>
        <Text style={styles.title}>Accident cover on duty</Text>
        <Text style={styles.sub}>From {premium}/month, cut from salary</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color="#8C93B8" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#12183A',
    borderWidth: 1,
    borderColor: '#232B55',
    borderRadius: 14,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#1B2350',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  text: {
    flex: 1,
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
    color: '#fff',
  },
  sub: {
    fontSize: 12,
    color: '#8C93B8',
    marginTop: 3,
  },
});
