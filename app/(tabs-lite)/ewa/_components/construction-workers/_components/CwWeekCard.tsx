import { StyleSheet, Text, View } from 'react-native';

export type DayStatus = 'earned' | 'rest' | 'working' | 'upcoming';

export type WeekDay = {
  day: string;
  status: DayStatus;
  isToday?: boolean;
};

type Props = {
  days: WeekDay[];
  weekRangeLabel: string;
};

const DAY_SYMBOL: Record<DayStatus, string> = {
  earned:   '✓',
  rest:     '–',
  working:  '•',
  upcoming: '',
};

const DEFAULT_WEEK: WeekDay[] = [
  { day: 'Mon', status: 'earned' },
  { day: 'Tue', status: 'earned' },
  { day: 'Wed', status: 'earned' },
  { day: 'Thu', status: 'rest' },
  { day: 'Fri', status: 'working', isToday: true },
  { day: 'Sat', status: 'upcoming' },
  { day: 'Sun', status: 'rest' },
];

export function CwWeekCard({ days = DEFAULT_WEEK, weekRangeLabel }: Props) {
  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <Text style={styles.title}>This week</Text>
        <Text style={styles.range}>{weekRangeLabel}</Text>
      </View>

      <View style={styles.grid}>
        {days.map((d) => (
          <View key={d.day} style={styles.col}>
            <Text style={[styles.dayName, d.isToday && styles.dayNameToday]}>
              {d.day}
            </Text>
            <View style={[styles.tile, tileStyle(d.status)]}>
              <Text style={[styles.tileText, tileTextStyle(d.status)]}>
                {DAY_SYMBOL[d.status]}
              </Text>
            </View>
          </View>
        ))}
      </View>

      <Text style={styles.legend}>✓ wage earned · • working today · – rest day</Text>
    </View>
  );
}

function tileStyle(status: DayStatus) {
  switch (status) {
    case 'earned':   return styles.tileEarned;
    case 'rest':     return styles.tileRest;
    case 'working':  return styles.tileWorking;
    case 'upcoming': return styles.tileUpcoming;
  }
}

function tileTextStyle(status: DayStatus) {
  switch (status) {
    case 'earned':  return styles.textEarned;
    case 'rest':    return styles.textRest;
    case 'working': return styles.textWorking;
    default:        return {};
  }
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#ebe5dd',
    borderRadius: 14,
    padding: 14,
  },
  head: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginBottom: 12,
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1f1a16',
  },
  range: {
    fontSize: 12,
    color: '#8a8079',
  },
  grid: {
    flexDirection: 'row',
    gap: 6,
  },
  col: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  dayName: {
    fontSize: 11,
    color: '#8a8079',
  },
  dayNameToday: {
    color: '#1f1a16',
    fontWeight: '700',
  },
  tile: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileEarned: {
    backgroundColor: '#e6f4ec',
  },
  tileRest: {
    backgroundColor: '#efebe6',
  },
  tileWorking: {
    backgroundColor: '#f59e0b',
    shadowColor: '#fde3b3',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 0,
    elevation: 0,
    borderWidth: 2,
    borderColor: '#fde3b3',
  },
  tileUpcoming: {
    backgroundColor: '#fff',
    borderWidth: 1.5,
    borderColor: '#ebe5dd',
  },
  tileText: {
    fontSize: 15,
    fontWeight: '700',
  },
  textEarned: {
    color: '#2f8f5b',
  },
  textRest: {
    color: '#8a8079',
  },
  textWorking: {
    color: '#2b1e15',
  },
  legend: {
    fontSize: 11,
    color: '#8a8079',
    marginTop: 10,
  },
});
