import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

export type WorkTask = {
  siteLabel: string;
  timeRange: string;
  status: 'done' | 'next' | 'pending';
};

type Props = {
  tasks: WorkTask[];
};

function StatusDot({ status }: { status: WorkTask['status'] }) {
  if (status === 'done') {
    return (
      <View style={[styles.dot, styles.dotDone]}>
        <Ionicons name="checkmark" size={13} color="#2f8f5b" strokeWidth={3} />
      </View>
    );
  }
  return <View style={[styles.dot, styles.dotNext]} />;
}

const STATUS_LABEL: Record<WorkTask['status'], string> = {
  done: 'Done',
  next: 'Next',
  pending: 'Later',
};

const STATUS_COLOR: Record<WorkTask['status'], string> = {
  done: '#2f8f5b',
  next: '#2a7d86',
  pending: '#6f6a7d',
};

export function HkTodayWork({ tasks }: Props) {
  return (
    <View style={styles.card}>
      <Text style={styles.title}>Today's work</Text>
      {tasks.map((task, i) => (
        <View key={i} style={[styles.row, i > 0 && styles.rowBorder]}>
          <StatusDot status={task.status} />
          <Text style={styles.task}>
            {task.siteLabel} · {task.timeRange}
          </Text>
          <Text style={[styles.status, { color: STATUS_COLOR[task.status] }]}>
            {STATUS_LABEL[task.status]}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#ece7df',
    borderRadius: 14,
    padding: 14,
  },
  title: {
    fontSize: 13,
    fontWeight: '600',
    color: '#1d1b2e',
    marginBottom: 10,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 6,
    fontSize: 13,
  },
  rowBorder: {
    borderTopWidth: 1,
    borderTopColor: '#ece7df',
    paddingTop: 10,
    marginTop: 4,
  },
  dot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotDone: {
    backgroundColor: '#e3f3ea',
  },
  dotNext: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#b9b3c4',
  },
  task: {
    flex: 1,
    fontSize: 13,
    color: '#1d1b2e',
  },
  status: {
    fontSize: 11,
    fontWeight: '600',
  },
});
