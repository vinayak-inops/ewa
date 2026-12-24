import { Redirect, useLocalSearchParams } from 'expo-router';

import { MonthTrendsContent } from '../_components/month-trends/MonthTrendsContent';

export default function MonthTrendsScreen() {
  const { employeeId } = useLocalSearchParams<{ employeeId?: string }>();
  if (!employeeId) return <Redirect href={'/(tabs-lite)/attendance' as any} />;
  return <MonthTrendsContent employeeId={employeeId} />;
}
