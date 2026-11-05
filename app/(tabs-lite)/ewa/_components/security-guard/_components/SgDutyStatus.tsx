import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

type Props = {
  dutyType: string;
  shiftTime: string;
  clientSite: string;
  postLabel: string;
};

export function SgDutyStatus({ dutyType, shiftTime, clientSite, postLabel }: Props) {
  const isNight = dutyType.toLowerCase().includes('night');

  return (
    <View style={styles.card}>
      <View style={styles.iconBox}>
        <Ionicons
          name={isNight ? 'moon-outline' : 'sunny-outline'}
          size={18}
          color="#F7B544"
        />
      </View>
      <View style={styles.meta}>
        <Text style={styles.title}>
          {dutyType} · {shiftTime}
        </Text>
        <Text style={styles.sub}>
          {clientSite}, {postLabel} · duty counted
        </Text>
      </View>
    </View>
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
  meta: {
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
