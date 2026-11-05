import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

type Props = {
  premiumPerDay: string;
};

export function GwOfferCards({ premiumPerDay }: Props) {
  return (
    <View style={styles.wrap}>
      {/* Accident cover — purple */}
      <Pressable style={[styles.offer, styles.purple]} android_ripple={{ color: '#e5defa' }}>
        <View style={[styles.iconBox, styles.purpleIcon]}>
          <Ionicons name="shield-checkmark-outline" size={20} color="#6a4fd6" />
        </View>
        <View style={styles.meta}>
          <Text style={styles.offerTitle}>Accident cover on the road</Text>
          <Text style={[styles.offerSub, styles.purpleText]}>
            Pay per day you work · {premiumPerDay}/day
          </Text>
        </View>
      </Pressable>

      {/* EV / bike on EMI — orange */}
      <Pressable style={[styles.offer, styles.orange]} android_ripple={{ color: '#fde8cc' }}>
        <View style={[styles.iconBox, styles.orangeIcon]}>
          <Ionicons name="bicycle-outline" size={20} color="#e07b1f" />
        </View>
        <View style={styles.meta}>
          <Text style={styles.offerTitle}>EV / bike on EMI</Text>
          <Text style={[styles.offerSub, styles.orangeText]}>EMI paid from each payout</Text>
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 10,
  },
  offer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 14,
    padding: 14,
  },
  purple: {
    backgroundColor: '#f1edfc',
  },
  orange: {
    backgroundColor: '#fff3e6',
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  purpleIcon: {},
  orangeIcon: {},
  meta: {
    flex: 1,
  },
  offerTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#1a1a1a',
  },
  offerSub: {
    fontSize: 11.5,
    marginTop: 2,
  },
  purpleText: {
    color: '#6a4fd6',
  },
  orangeText: {
    color: '#e07b1f',
  },
});
