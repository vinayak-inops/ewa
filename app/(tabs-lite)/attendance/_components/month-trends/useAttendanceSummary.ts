import { useSelector } from 'react-redux';

import { useGetRequest } from '@/hooks/api/useGetRequest';
import { RootState } from '@/store';

import { useSelectedEmployeeId } from './SelectedEmployee';

/** POST <base>/api/query/attendance/summary — response shape. Hours/late/early are in minutes. */
export type AttendanceSummary = {
  fromDate: string;
  toDate: string;
  totalPresentDays: number;
  totalLeaves: number;
  totalWFH: number;
  totalHolidays: number;
  totalWeekOffs: number;
  totalHoursWorked: number;
  totalExtraHours: number;
  totalLateIn: number;
  lateInCount: number;
  totalEarlyOut: number;
  earlyOutCount: number;
};

const pad = (n: number) => String(n).padStart(2, '0');
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** Summary for the whole calendar month containing `month`. */
export function useAttendanceSummary(month: Date) {
  const employeeID = useSelectedEmployeeId();
  const tenantCode = useSelector((s: RootState) => s.role.org) ?? '';

  const fromDate = ymd(new Date(month.getFullYear(), month.getMonth(), 1));
  const toDate = ymd(new Date(month.getFullYear(), month.getMonth() + 1, 0));

  const { data, loading, error, refetch } = useGetRequest<AttendanceSummary>({
    url: 'summary',
    method: 'POST',
    data: {
      tenantCode, organizationCode: tenantCode, employeeID,
      fromDate, toDate, selectionType: 'custom',
    },
    enabled: !!(tenantCode && employeeID),
  });

  return { summary: data, loading, error, refetch, fromDate, toDate };
}
