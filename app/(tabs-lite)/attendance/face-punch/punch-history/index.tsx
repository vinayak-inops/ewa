import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ActivityIndicator, FlatList, Pressable, StatusBar, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DayCard } from './_components/PunchHistoryDayCard';
import { EmptyState } from './_components/EmptyState';
import { ErrorState } from './_components/ErrorState';
import { usePunchHistory } from './_hooks/usePunchHistory';

export default function PunchHistoryScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ shiftName?: string; shiftStart?: string; shiftEnd?: string; employeeId?: string }>();

  const shiftName  = params.shiftName  ?? 'B Shift';
  const shiftStart = params.shiftStart ?? '14:00';
  const shiftEnd   = params.shiftEnd   ?? '22:00';

  const { loading, loadingMore, hasMore, hasError, groups, loadMore, retry } = usePunchHistory(shiftEnd, params.employeeId);

  return (
    <View className="flex-1 bg-[#f5f6fa]">
      <StatusBar barStyle="light-content" backgroundColor="#1b2033" />

      {/* Header */}
      <View
        className="bg-[#1f2433] px-4 pb-3.5 flex-row items-center gap-3.5"
        style={{ paddingTop: insets.top + 14 }}
      >
        <Pressable onPress={() => router.back()} hitSlop={8} className="p-1">
          <Ionicons name="arrow-back" size={22} color="#fff" />
        </Pressable>
        <View className="flex-1">
          <Text className="text-white text-[17px] font-bold">Punch history</Text>
          <Text className="text-[#c4c9d6] text-xs mt-0.5">{shiftName} · {shiftStart}–{shiftEnd}</Text>
        </View>
        <View className="flex-row items-center gap-4">
          <Pressable onPress={() => router.push('/(tabs-lite)/notifications' as any)} hitSlop={8}>
            <Ionicons name="notifications-outline" size={20} color="#fff" />
          </Pressable>
          <Pressable onPress={() => router.push('/(tabs-lite)/settings' as any)} hitSlop={8}>
            <Ionicons name="settings-outline" size={20} color="#fff" />
          </Pressable>
        </View>
      </View>

      {/* Body */}
      {loading && groups.length === 0 ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color="#1b2033" />
        </View>
      ) : hasError && groups.length === 0 ? (
        <ErrorState onRetry={retry} />
      ) : (
        <FlatList
          className="flex-1"
          data={groups}
          keyExtractor={(group) => group.key}
          renderItem={({ item: group, index }) => (
            <View>
              <DayCard group={group} />
              {index < groups.length - 1 && <View className="h-px bg-[#e3e6ec] mt-4" />}
            </View>
          )}
          contentContainerStyle={{ paddingBottom: insets.bottom + 40, flexGrow: 1 }}
          showsVerticalScrollIndicator={false}
          maintainVisibleContentPosition={{ minIndexForVisible: 0 }}
          onEndReached={loadMore}
          onEndReachedThreshold={0.25}
          ListEmptyComponent={<EmptyState onGoBack={() => router.back()} />}
          ListFooterComponent={(loadingMore || (loading && groups.length > 0)) && hasMore ? (
            <View className="py-5 items-center gap-2">
              <ActivityIndicator size="small" color="#1b2033" />
              <Text className="text-[11px] text-gray-500">Loading more punches…</Text>
            </View>
          ) : null}
        />
      )}
    </View>
  );
}
