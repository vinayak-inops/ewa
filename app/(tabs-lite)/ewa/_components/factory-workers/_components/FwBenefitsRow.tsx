import { Pressable, StyleSheet, Text, View } from 'react-native';

type Props = {
  pfBalance: string;
  uanLinked: boolean;
  esiActive: boolean;
};

export function FwBenefitsRow({ pfBalance, uanLinked, esiActive }: Props) {
  return (
    <View style={styles.row}>
      {/* PF card — green tint */}
      <Pressable style={[styles.card, styles.green]}>
        <Text style={styles.label}>PF balance</Text>
        <Text style={styles.value}>{pfBalance}</Text>
        <Text style={styles.sub}>{uanLinked ? 'UAN linked' : 'UAN not linked'}</Text>
      </Pressable>

      {/* ESI card — blue tint */}
      <Pressable style={[styles.card, styles.blue]}>
        <Text style={styles.label}>ESI card</Text>
        <Text style={styles.value}>{esiActive ? 'Active' : 'Inactive'}</Text>
        <Text style={styles.sub}>Family covered · show at clinic</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 12,
  },
  card: {
    flex: 1,
    borderRadius: 14,
    padding: 12,
    gap: 2,
  },
  green: {
    backgroundColor: '#e9f7ef',
  },
  blue: {
    backgroundColor: '#eaf0fd',
  },
  label: {
    fontSize: 12,
    color: '#6b7280',
    fontWeight: '500',
  },
  value: {
    fontSize: 20,
    fontWeight: '800',
    color: '#141a2b',
    marginTop: 2,
  },
  sub: {
    fontSize: 11,
    color: '#6b7280',
    marginTop: 2,
  },
});
