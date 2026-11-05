import { Pressable, StyleSheet, Text, View } from 'react-native';

type Props = {
  availableBalance: string;
  dutiesCount: number;
  includesOvertime: boolean;
  onWithdraw: () => void;
};

export function SgHero({ availableBalance, dutiesCount, includesOvertime, onWithdraw }: Props) {
  return (
    <View style={styles.hero}>
      <Text style={styles.label}>Available to withdraw</Text>
      <Text style={styles.amount}>{availableBalance}</Text>
      <Text style={styles.sub}>
        {dutiesCount} {dutiesCount === 1 ? 'duty' : 'duties'} counted
        {includesOvertime ? ' · includes overtime' : ''}
      </Text>
      <Pressable style={styles.withdrawBtn} onPress={onWithdraw} android_ripple={{ color: '#d4960e' }}>
        <Text style={styles.withdrawText}>Withdraw now</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    background: undefined,
    backgroundColor: '#1A2558',
    borderWidth: 1,
    borderColor: '#2B3878',
    borderRadius: 16,
    padding: 18,
    paddingBottom: 16,
  },
  label: {
    fontSize: 13,
    color: '#B8C0E6',
  },
  amount: {
    fontSize: 40,
    fontWeight: '800',
    color: '#fff',
    letterSpacing: -0.5,
    marginTop: 4,
    marginBottom: 4,
  },
  sub: {
    fontSize: 12,
    color: '#B8C0E6',
  },
  withdrawBtn: {
    marginTop: 14,
    width: '100%',
    backgroundColor: '#F7B544',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  withdrawText: {
    color: '#1A1405',
    fontSize: 16,
    fontWeight: '700',
  },
});
