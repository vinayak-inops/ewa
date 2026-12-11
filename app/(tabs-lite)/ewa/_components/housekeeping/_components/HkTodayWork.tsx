import { Ionicons } from '@expo/vector-icons';
import { Text, View } from 'react-native';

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
      <View className="w-6 h-6 rounded-full shrink-0 items-center justify-center bg-[#e3f3ea]">
        <Ionicons name="checkmark" size={13} color="#2f8f5b" />
      </View>
    );
  }
  return <View className="w-6 h-6 rounded-full shrink-0 border-[1.5px] border-dashed border-[#b9b3c4]" />;
}

const STATUS_LABEL: Record<WorkTask['status'], string> = {
  done: 'Done',
  next: 'Next',
  pending: 'Later',
};

const STATUS_CLASS: Record<WorkTask['status'], string> = {
  done: 'text-[#2f8f5b]',
  next: 'text-[#2a7d86]',
  pending: 'text-[#6f6a7d]',
};

export function HkTodayWork({ tasks }: Props) {
  return (
    <View className="bg-white border border-[#ece7df] rounded-[14px] p-[14px]">
      <Text className="text-[13px] font-semibold text-[#1d1b2e] mb-[10px]">Today's work</Text>
      {tasks.map((task, i) => (
        <View
          key={i}
          className={`flex-row items-center gap-[10px] py-[6px]${i > 0 ? ' border-t border-[#ece7df] pt-[10px] mt-1' : ''}`}
        >
          <StatusDot status={task.status} />
          <Text className="flex-1 text-[13px] text-[#1d1b2e]">
            {task.siteLabel} · {task.timeRange}
          </Text>
          <Text className={`text-[11px] font-semibold ${STATUS_CLASS[task.status]}`}>
            {STATUS_LABEL[task.status]}
          </Text>
        </View>
      ))}
    </View>
  );
}
