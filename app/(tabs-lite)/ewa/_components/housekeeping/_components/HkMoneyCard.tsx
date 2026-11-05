import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

type Props = {
  availableBalance: string;
  onTakeMoney: () => void;
};

function CashIllustration() {
  return (
    <View style={styles.cashWrap}>
      {/* Back note */}
      <View style={[styles.note, styles.noteBack]} />
      {/* Front note */}
      <View style={[styles.note, styles.noteFront]}>
        <View style={styles.noteCircle} />
      </View>
    </View>
  );
}

export function HkMoneyCard({ availableBalance, onTakeMoney }: Props) {
  return (
    <View style={styles.card}>
      <CashIllustration />
      <Text style={styles.label}>You can take</Text>
      <Text style={styles.amount}>{availableBalance}</Text>
      <Pressable style={styles.btn} onPress={onTakeMoney} android_ripple={{ color: '#ebe5fb' }}>
        <Ionicons name="arrow-down" size={18} color="#4a2a9a" />
        <Text style={styles.btnText}>Take money</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#4a2a9a',
    borderRadius: 18,
    padding: 22,
    paddingBottom: 16,
    alignItems: 'center',
  },
  cashWrap: {
    width: 56,
    height: 42,
    marginBottom: 8,
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  note: {
    position: 'absolute',
    width: 44,
    height: 28,
    borderRadius: 5,
  },
  noteBack: {
    backgroundColor: '#7fcf9f',
    top: 0,
    left: 6,
    transform: [{ rotate: '-4deg' }],
  },
  noteFront: {
    backgroundColor: '#a6e3c0',
    bottom: 0,
    left: 0,
    borderWidth: 1.5,
    borderColor: '#4a2a9a',
    alignItems: 'center',
    justifyContent: 'center',
  },
  noteCircle: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: 'rgba(74,42,154,0.35)',
  },
  label: {
    fontSize: 13,
    color: '#c9bdf0',
    marginBottom: 2,
  },
  amount: {
    fontSize: 34,
    fontWeight: '800',
    color: '#fff',
    letterSpacing: -0.5,
    marginBottom: 14,
  },
  btn: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#fff',
    borderRadius: 12,
    paddingVertical: 14,
  },
  btnText: {
    color: '#4a2a9a',
    fontSize: 15,
    fontWeight: '700',
  },
});
