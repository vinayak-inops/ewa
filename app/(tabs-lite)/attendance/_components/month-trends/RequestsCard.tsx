import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { useSelector } from 'react-redux';

import { useGetRequest } from '@/hooks/api/useGetRequest';
import { RootState } from '@/store';

import { useSelectedEmployeeId } from './SelectedEmployee';
import type { DayRecord } from './types';

const LEAVE_LABEL: Record<string, string> = {
  CL: 'Casual', SL: 'Sick', EL: 'Earned', PL: 'Privilege', ML: 'Maternity',
  CO: 'Comp off', COMPOFF: 'Comp off', LWP: 'Unpaid', AL: 'Annual',
};
type Counts = { approvedCount?: number; pendingCount?: number; failedCount?: number; rejectedCount?: number };
const pad = (n: number) => String(n).padStart(2, '0');

type RowProps = {
  color: string; bg: string; icon: React.ComponentProps<typeof Ionicons>['name'];
  title: string; text: React.ReactNode; end?: React.ReactNode; first?: boolean;
};

function RequestRow({ color, bg, icon, title, text, end, first }: RowProps) {
  return (
    <View className={`flex-row items-center py-3 ${first ? '' : 'border-t border-gray-200'}`} style={{ gap: 12 }}>
      <View className="w-9 h-9 rounded-[10px] items-center justify-center" style={{ backgroundColor: bg }}>
        <Ionicons name={icon} size={19} color={color} />
      </View>
      <View className="flex-1">
        <Text className="text-sm font-bold text-gray-900">{title}</Text>
        {typeof text === 'string' ? <Text className="text-xs text-gray-500">{text}</Text> : text}
      </View>
      {end}
    </View>
  );
}

export function RequestsCard({ days, monthName, month }: { days: DayRecord[]; monthName: string; month: Date }) {
  const employeeID = useSelectedEmployeeId();
  const tenantCode = useSelector((s: RootState) => s.role.org) ?? '';
  const enabled = !!(tenantCode && employeeID);
  const y = month.getFullYear(), m = month.getMonth();
  const fromDate = `${y}-${pad(m + 1)}-01`;
  const toDate = `${y}-${pad(m + 1)}-${pad(new Date(y, m + 1, 0).getDate())}`;

  const bal = useGetRequest<{ balances?: { leaveCode: string; balance: number }[] }[]>({
    url: 'leaveBalance/leaveBalance', method: 'POST', attendance: false, data: { employeeID }, enabled,
  });
  const counts = useGetRequest<Record<string, Counts>>({
    url: 'applications/totalCount', method: 'POST', attendance: false,
    data: { employeeID, fromDate, toDate }, enabled: !!employeeID,
  });
  const hol = useGetRequest<{ holidayName: string; holidayDate: string }[]>({
    url: 'userDashboard/upcomingHolidays', method: 'POST', attendance: false,
    data: { employeeID, tenantCode, organizationCode: tenantCode }, enabled,
  });

  const fmt = (n: number) => String(Math.round((Number(n) || 0) * 10) / 10);
  const balances = (Array.isArray(bal.data) ? bal.data : []).flatMap(d => d?.balances ?? []);
  const totalLeave = balances.reduce((a, b) => a + (Number(b.balance) || 0), 0);

  const reg = ['EDIT_PUNCH', 'FORGOT_PUNCH'].map(k => counts.data?.[k]);
  const sum = (f: keyof Counts) => reg.reduce((a, c) => a + (c?.[f] ?? 0), 0);

  const prefix = `${y}-${pad(m + 1)}-`;
  const apiHolidays = (Array.isArray(hol.data) ? hol.data : [])
    .filter(h => h.holidayDate?.startsWith(prefix))
    .map(h => ({ date: `${Number(h.holidayDate.slice(8, 10))} ${monthName}`, name: h.holidayName }));
  const holidays = apiHolidays;
  const [expanded, setExpanded] = useState(false);
  const LIMIT = 3;
  const more = holidays.length > LIMIT;

  return (
    <View className="bg-white rounded-2xl p-4">
      <View className="flex-row justify-between items-center">
        <Text className="text-[15px] font-bold text-gray-900">Leave &amp; requests</Text>
      </View>
      <RequestRow
        first color="#2160e8" bg="#e8effd" icon="calendar-outline" title="Leave balance"
        text={balances.length ? balances.map(b => `${LEAVE_LABEL[b.leaveCode?.toUpperCase()] ?? b.leaveCode} ${fmt(b.balance)}`).join(' · ') : bal.loading ? 'Loading…' : 'No leave balance'}
        end={<Text className="text-[13px] font-bold text-gray-900">{fmt(totalLeave)} days</Text>}
      />
      <RequestRow
        color="#c26a12" bg="#fdf0e1" icon="time-outline" title="Regularization"
        text={counts.loading && !counts.data ? 'Loading…' : `${sum('pendingCount')} pending · ${sum('approvedCount')} approved · ${sum('rejectedCount')} rejected`}
      />
      <RequestRow
        color="#1e7a4a" bg="#e6f3eb" icon="star-outline" title="Holidays"
        text={holidays.length === 0 ? 'None marked this month' : (
          <View>
            {expanded ? holidays.map((h, i) => (
              <View key={i} className="flex-row justify-between py-0.5" style={{ gap: 8 }}>
                <Text className="text-xs text-gray-500">{h.date}</Text>
                {h.name ? <Text className="text-xs text-gray-700 flex-1 text-right" numberOfLines={1}>{h.name}</Text> : null}
              </View>
            )) : (
              <Text className="text-xs text-gray-500">{holidays.slice(0, LIMIT).map(h => h.date).join(', ')}{more ? '…' : ''}</Text>
            )}
            {more ? (
              <Pressable onPress={() => setExpanded(e => !e)} hitSlop={8} className="mt-1">
                <Text className="text-xs font-bold text-[#1e6b3e]">{expanded ? 'Show less' : `Show more (${holidays.length - LIMIT})`}</Text>
              </Pressable>
            ) : null}
          </View>
        )}
        end={<Text className="text-[13px] font-bold text-gray-900">{holidays.length || '–'}</Text>}
      />
    </View>
  );
}
