import { useGetRequest } from '@/hooks/api/useGetRequest';
import { useRolePermissions } from '@/hooks/api/useRolePermissions';
import { useCanAccess } from '@/hooks/auth/useScreenPermissions';
import { useAppSelector } from '@/hooks/useAppSelector';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StatusBar, Text, TextInput, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import ApproverRequestsSection, { ApproverRequestsSectionHandle } from './_components/ApproverRequestsSection';
import ServiceIcon from './_components/ServiceIcon';
import MyRequestsSection, { MyRequestsSectionHandle } from './_components/MyRequestsSection';

type ServiceDef = {
  title: string;
  approverTitle: string;
  icon: React.ComponentProps<typeof Ionicons>['name'];
  applierRoute: string;
  approverRoute: string;
};

type TabId = 'mine' | 'team';

const LEAVE_POPUP_ROUTE = '__leave_popup__';

const SERVICES: ServiceDef[] = [
  { title: 'Leave Application', approverTitle: 'Leave Approval', icon: 'calendar-outline', applierRoute: LEAVE_POPUP_ROUTE, approverRoute: LEAVE_POPUP_ROUTE },
  { title: 'Edit Punch', approverTitle: 'Punch Edit Approval', icon: 'create-outline', applierRoute: '/(tabs-lite)/applications/edit-punch', approverRoute: '/(tabs-lite)/applications/edit-punch' },
  { title: 'Shift Change', approverTitle: 'Shift Change Approval', icon: 'time-outline', applierRoute: '/(tabs-lite)/applications/shift-change', approverRoute: '/(tabs-lite)/applications/shift-change' },
  { title: 'Out Duty', approverTitle: 'Out Duty Approval', icon: 'navigate-outline', applierRoute: '/(tabs-lite)/applications/out-duty-application', approverRoute: '/(tabs-lite)/applications/out-duty-application' },
  { title: 'OT Apply', approverTitle: 'OT Approval', icon: 'briefcase-outline', applierRoute: '/(tabs-lite)/applications/ot-application', approverRoute: '/(tabs-lite)/applications/ot-application' },
  { title: 'Work From Home', approverTitle: 'WFH Approval', icon: 'home-outline', applierRoute: '/(tabs-lite)/applications/wfh-application', approverRoute: '/(tabs-lite)/applications/wfh-application' },
  { title: 'Punch Apply', approverTitle: 'Punch Approval', icon: 'finger-print-outline', applierRoute: '/(tabs-lite)/applications/punch-application', approverRoute: '/(tabs-lite)/applications/punch-application' },
  { title: 'Encashment', approverTitle: 'Encashment Approval', icon: 'cash-outline', applierRoute: '/(tabs-lite)/applications/encashment-application', approverRoute: '/(tabs-lite)/applications/encashment-application' },
  { title: 'Comp Off', approverTitle: 'Comp Off Approval', icon: 'swap-horizontal-outline', applierRoute: '/(tabs-lite)/applications/compoff-application', approverRoute: '/(tabs-lite)/applications/compoff-application' },
];

const ACTION_ITEMS = [
  { id: 'a1', tag: 'ACTION NEEDED', title: '1 missing punch on 05 Dec', desc: 'Punch out not recorded', btn: 'Fix now', icon: 'time-outline' as const },
  { id: 'a2', tag: 'ACTION NEEDED', title: 'Leave balance expiring', desc: 'Earned leaves lapse on 31 Dec', btn: 'Apply', icon: 'calendar-outline' as const },
  { id: 'a3', tag: 'INFO', title: 'Shift roster updated', desc: 'Review your shift for next week', btn: 'View', icon: 'swap-horizontal-outline' as const },
];

/** Names for leave codes the API returns (unknown codes are shown as the code). */
const LEAVE_LABEL: Record<string, string> = {
  CL: 'Casual', SL: 'Sick', EL: 'Earned', PL: 'Privilege', ML: 'Maternity',
  CO: 'Comp off', COMPOFF: 'Comp off', LWP: 'Unpaid', AL: 'Annual',
};

type LeaveBalanceRow = { leaveCode: string; leaveTitle?: string; balance: number };

/* ── Sub-components ── */

/** POST /api/query/leaveBalance/leaveBalance  { employeeID } → [{ balances: [{ leaveCode, balance }] }] */
function LeaveBalanceCard({ onApply }: { onApply: () => void }) {
  const employeeID = useAppSelector(s => s.role.employeeId) ?? '';
  const { data, loading, error } = useGetRequest<{ balances?: LeaveBalanceRow[] }[]>({
    url: 'leaveBalance/leaveBalance',
    method: 'POST',
    attendance: false,
    data: { employeeID },
    enabled: !!employeeID,
  });

  const rows = (Array.isArray(data) ? data : []).flatMap(d => d?.balances ?? []);
  const fmt = (n: number) => String(Math.round((Number(n) || 0) * 10) / 10);

  return (
    <View className="bg-white rounded-2xl border border-slate-100 mx-4 overflow-hidden">
      <View className="flex-row justify-between items-center px-4 pt-3.5 pb-3">
        <Text className="text-sm font-semibold text-slate-800">Leave balance</Text>
        <Pressable onPress={onApply}>
          <Text className="text-[13px] font-semibold text-[#1f6b3f]">Apply leave ›</Text>
        </Pressable>
      </View>
      {rows.length > 0 ? (
        <View className="flex-row flex-wrap border-t border-slate-100">
          {rows.map((item, idx) => (
            <View
              key={`${item.leaveCode}-${idx}`}
              className={`py-3 items-center border-slate-100 ${idx % 4 !== 3 && idx !== rows.length - 1 ? 'border-r' : ''} ${idx >= 4 ? 'border-t' : ''}`}
              style={{ width: `${100 / Math.min(rows.length, 4)}%` }}
            >
              <Text className="text-base font-bold text-slate-800">{fmt(item.balance)}</Text>
              <Text className="text-[11px] text-slate-400 mt-0.5" numberOfLines={1}>
                {LEAVE_LABEL[item.leaveCode?.toUpperCase()] ?? item.leaveTitle ?? item.leaveCode}
              </Text>
            </View>
          ))}
        </View>
      ) : (
        <View className="border-t border-slate-100 py-4 items-center">
          {loading
            ? <ActivityIndicator size="small" color="#1f6b3f" />
            : <Text className="text-xs text-slate-400">{error ? "Couldn't load leave balance" : 'No leave balance found'}</Text>}
        </View>
      )}
    </View>
  );
}

function ActionCarousel({ onAction }: { onAction: (btn: string) => void }) {
  const [idx, setIdx] = useState(0);
  const item = ACTION_ITEMS[idx];
  return (
    <View className="bg-[#1f6b3f] rounded-2xl mx-4 mt-3 p-4">
      <View className="flex-row items-center gap-3">
        <View className="w-10 h-10 rounded-[10px] bg-[#fde8e8] items-center justify-center">
          <Ionicons name={item.icon} size={20} color="#d64545" />
        </View>
        <View className="flex-1">
          <Text className="text-[10px] font-bold tracking-widest text-[#ffd27a] mb-0.5">{item.tag}</Text>
          <Text className="text-[15px] font-bold text-white leading-[20px]">{item.title}</Text>
          <Text className="text-xs text-[#cfe6d8] mt-0.5">{item.desc}</Text>
        </View>
        <Pressable className="bg-white rounded-full px-3.5 py-2 active:opacity-80" onPress={() => onAction(item.btn)}>
          <Text className="text-[13px] font-bold text-[#1f6b3f]">{item.btn}</Text>
        </Pressable>
      </View>
      <View className="flex-row justify-between items-center mt-3">
        <View className="flex-row gap-1">
          {ACTION_ITEMS.map((_, i) => (
            <View key={i} className={`h-1.5 rounded-full bg-white ${i === idx ? "w-4 opacity-100" : "w-1.5 opacity-35"}`} />
          ))}
        </View>
        <Pressable onPress={() => setIdx((idx + 1) % ACTION_ITEMS.length)}>
          <Text className="text-xs text-[#cfe6d8]">{idx + 1} of {ACTION_ITEMS.length} ›</Text>
        </Pressable>
      </View>
    </View>
  );
}

function ServiceGrid({ services, mode, getRoute, onLeavePress }: {
  services: ServiceDef[]; mode: 'applier' | 'approver';
  getRoute: (svc: ServiceDef) => string; onLeavePress: () => void;
}) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const filtered = services.filter((s) => {
    const label = mode === 'approver' ? s.approverTitle : s.title;
    return label.toLowerCase().includes(query.toLowerCase());
  });
  const rows: ServiceDef[][] = [];
  for (let i = 0; i < filtered.length; i += 3) rows.push(filtered.slice(i, i + 3));

  return (
    <View>
      <View className="flex-row items-center bg-white border border-slate-200 rounded-xl mx-4 mt-3 px-3.5 py-2.5 gap-2">
        <Ionicons name="search-outline" size={16} color="#94a3b8" />
        <TextInput className="flex-1 text-sm text-slate-700" placeholder="Search services" placeholderTextColor="#94a3b8" value={query} onChangeText={setQuery} />
      </View>
      <View className="flex-row justify-between items-center mx-4 mt-4 mb-2.5">
        <Text className="text-[11px] font-bold tracking-widest text-slate-400 uppercase">
          {mode === 'approver' ? 'Approvals' : 'All services'} · {filtered.length}
        </Text>
      </View>
      <View className="mx-4 gap-2.5">
        {rows.map((row, ri) => (
          <View key={ri} className="flex-row gap-2.5">
            {row.map((svc) => {
              const label = mode === 'approver' ? svc.approverTitle : svc.title;
              return (
                <Pressable
                  key={svc.title}
                  className="flex-1 bg-white border border-slate-100 rounded-xl py-3.5 px-1.5 items-center gap-2 active:scale-95 active:opacity-80"
                  onPress={() => {
                    const route = getRoute(svc);
                    if (route === LEAVE_POPUP_ROUTE) onLeavePress();
                    else router.push(route as any);
                  }}
                >
                  <ServiceIcon name={svc.title} size={48} />
                  <Text className="text-[11px] font-medium text-slate-700 text-center leading-[14px]" numberOfLines={2}>{label}</Text>
                </Pressable>
              );
            })}
            {Array.from({ length: 3 - row.length }).map((_, pi) => (
              <View key={`pad-${pi}`} className="flex-1" />
            ))}
          </View>
        ))}
        {filtered.length === 0 && <Text className="text-center text-slate-400 text-sm py-6">No services found</Text>}
      </View>
    </View>
  );
}

function LeaveTypePopup({ visible, onClose, onShortDay, onLongDay }: {
  visible: boolean; onClose: () => void; onShortDay: () => void; onLongDay: () => void;
}) {
  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={onClose}>
      <View className="flex-1 bg-black/[0.45] justify-end">
        <Pressable className="flex-1" onPress={onClose} />
        <View className="bg-white rounded-tl-3xl rounded-tr-3xl px-5 pt-3 pb-8 gap-1">
          <View className="w-10 h-1 rounded-sm bg-slate-200 self-center mb-3.5" />
          <Text className="text-[18px] font-extrabold text-[#0f172a] mb-0.5">Select Leave Type</Text>
          <Text className="text-[13px] text-slate-500 mb-3.5">Choose the type of leave you want to apply for</Text>
          <Pressable className="mb-2 active:opacity-75" onPress={onShortDay}>
            <View className="flex-row items-center gap-3.5 bg-[#f8fafc] rounded-2xl p-3.5 border border-slate-200">
              <View className="w-[46px] h-[46px] rounded-[14px] items-center justify-center bg-[#eff6ff]">
                <Ionicons name="partly-sunny-outline" size={22} color="#1d4ed8" />
              </View>
              <View className="flex-1 gap-0.5">
                <Text className="text-[15px] font-bold text-[#0f172a]">Short Day Leave</Text>
                <Text className="text-xs text-slate-500">Half day or short absence</Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color="#94a3b8" />
            </View>
          </Pressable>
          <Pressable className="mb-2 active:opacity-75" onPress={onLongDay}>
            <View className="flex-row items-center gap-3.5 bg-[#f8fafc] rounded-2xl p-3.5 border border-slate-200">
              <View className="w-[46px] h-[46px] rounded-[14px] items-center justify-center bg-[#f0fdf4]">
                <Ionicons name="calendar-clear-outline" size={22} color="#15803d" />
              </View>
              <View className="flex-1 gap-0.5">
                <Text className="text-[15px] font-bold text-[#0f172a]">Long Day Leave</Text>
                <Text className="text-xs text-slate-500">Full day or multi-day absence</Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color="#94a3b8" />
            </View>
          </Pressable>
          <Pressable className="mt-1.5 py-3.5 items-center rounded-[14px] border border-slate-200" onPress={onClose}>
            <Text className="text-[15px] font-semibold text-slate-500">Cancel</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

/* ── Main Screen ── */

export default function ApplicationsHubScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const { loading } = useRolePermissions();

  const employeeId = useAppSelector(s => s.role.employeeId) ?? ""
  const tenantCode = useAppSelector(s => s.role.org) ?? ""

  const [leaveApproverCount,      setLeaveApproverCount]      = useState(0)
  const [editPunchApproverCount,  setEditPunchApproverCount]  = useState(0)
  const [shiftApproverCount,      setShiftApproverCount]      = useState(0)
  const [outDutyApproverCount,    setOutDutyApproverCount]    = useState(0)
  const [otApproverCount,         setOtApproverCount]         = useState(0)
  const [punchApproverCount,      setPunchApproverCount]      = useState(0)
  const [wfhApproverCount,        setWfhApproverCount]        = useState(0)
  const [encashmentApproverCount, setEncashmentApproverCount] = useState(0)
  const [compoffApproverCount,    setCompoffApproverCount]    = useState(0)

  const approverBase = React.useMemo(() => ({
    tenantCode,
    organizationCode: tenantCode,
    approverEmployeeID: employeeId,
  }), [tenantCode, employeeId])

  const approverHeaders = React.useMemo(() => ({
    'X-Tenant':  tenantCode,
    'X-User-Id': employeeId,
  }), [tenantCode, employeeId])

  useGetRequest({ url: 'applications/approver/forApproval', attendance: false, method: 'POST', data: { ...approverBase, collections: ['leaveApplication']            }, headers: approverHeaders, params: { offset: 0, limit: 1 }, onSuccess: (res: any) => setLeaveApproverCount(res?.totalCount ?? 0) })
  useGetRequest({ url: 'applications/approver/forApproval', attendance: false, method: 'POST', data: { ...approverBase, collections: ['editPunchApplication']        }, headers: approverHeaders, params: { offset: 0, limit: 1 }, onSuccess: (res: any) => setEditPunchApproverCount(res?.totalCount ?? 0) })
  useGetRequest({ url: 'applications/approver/forApproval', attendance: false, method: 'POST', data: { ...approverBase, collections: ['shiftChangeApplication']     }, headers: approverHeaders, params: { offset: 0, limit: 1 }, onSuccess: (res: any) => setShiftApproverCount(res?.totalCount ?? 0) })
  useGetRequest({ url: 'applications/approver/forApproval', attendance: false, method: 'POST', data: { ...approverBase, collections: ['outDutyApplication']         }, headers: approverHeaders, params: { offset: 0, limit: 1 }, onSuccess: (res: any) => setOutDutyApproverCount(res?.totalCount ?? 0) })
  useGetRequest({ url: 'applications/approver/forApproval', attendance: false, method: 'POST', data: { ...approverBase, collections: ['otApplication']              }, headers: approverHeaders, params: { offset: 0, limit: 1 }, onSuccess: (res: any) => setOtApproverCount(res?.totalCount ?? 0) })
  useGetRequest({ url: 'applications/approver/forApproval', attendance: false, method: 'POST', data: { ...approverBase, collections: ['forgotPunchApplication']     }, headers: approverHeaders, params: { offset: 0, limit: 1 }, onSuccess: (res: any) => setPunchApproverCount(res?.totalCount ?? 0) })
  useGetRequest({ url: 'applications/approver/forApproval', attendance: false, method: 'POST', data: { ...approverBase, collections: ['wfhApplication']             }, headers: approverHeaders, params: { offset: 0, limit: 1 }, onSuccess: (res: any) => setWfhApproverCount(res?.totalCount ?? 0) })
  useGetRequest({ url: 'applications/approver/forApproval', attendance: false, method: 'POST', data: { ...approverBase, collections: ['leaveEncashmentApplication'] }, headers: approverHeaders, params: { offset: 0, limit: 1 }, onSuccess: (res: any) => setEncashmentApproverCount(res?.totalCount ?? 0) })
  useGetRequest({ url: 'applications/approver/forApproval', attendance: false, method: 'POST', data: { ...approverBase, collections: ['compOffApplication']         }, headers: approverHeaders, params: { offset: 0, limit: 1 }, onSuccess: (res: any) => setCompoffApproverCount(res?.totalCount ?? 0) })

  const approverCounts = React.useMemo<Record<string, number>>(() => ({
    'Leave':        leaveApproverCount,
    'Edit Punch':   editPunchApproverCount,
    'Shift Change': shiftApproverCount,
    'Out Duty':     outDutyApproverCount,
    'OT Apply':     otApproverCount,
    'Punch Apply':  punchApproverCount,
    'Work From Home': wfhApproverCount,
    'Encashment':   encashmentApproverCount,
    'Comp Off':     compoffApproverCount,
  }), [leaveApproverCount, editPunchApproverCount, shiftApproverCount, outDutyApproverCount, otApproverCount, punchApproverCount, wfhApproverCount, encashmentApproverCount, compoffApproverCount])

  const a0  = useCanAccess('applicationApplier', 'leave');
  const a1  = useCanAccess('applicationApplier', 'specialLeave');
  const a2  = useCanAccess('applicationApplier', 'editPunchApplication');
  const a3  = useCanAccess('applicationApplier', 'shiftChange');
  const a4  = useCanAccess('applicationApplier', 'outDuty');
  const a5  = useCanAccess('applicationApplier', 'overtime');
  const a6  = useCanAccess('applicationApplier', 'wfh');
  const a7  = useCanAccess('applicationApplier', 'punch');
  const a8  = useCanAccess('applicationApplier', 'encashment');
  const a9  = useCanAccess('applicationApplier', 'compOff');

  const applierFlags = [a0 || a1, a2, a3, a4, a5, a6, a7, a8, a9];
  const visibleApplier = loading ? [] : SERVICES.filter((_, i) => applierFlags[i]);

  const [tab, setTab] = useState<TabId>('mine');
  const [leavePopupVisible, setLeavePopupVisible] = useState(false);
  const [leaveMode, setLeaveMode] = useState<'applier' | 'approver'>('applier');

  const myRequestsRef = useRef<MyRequestsSectionHandle>(null)
  const approverRequestsRef = useRef<ApproverRequestsSectionHandle>(null)

  const handleMainScroll = useCallback((e: { nativeEvent: { layoutMeasurement: { height: number }; contentOffset: { y: number }; contentSize: { height: number } } }) => {
    const { layoutMeasurement, contentOffset, contentSize } = e.nativeEvent
    const scrolled = (contentOffset.y + layoutMeasurement.height) / contentSize.height
    if (scrolled >= 0.8) {
      if (tab === 'mine') myRequestsRef.current?.loadMore()
      else approverRequestsRef.current?.loadMore()
    }
  }, [tab])

  const teamCount = Object.values(approverCounts).reduce((s, n) => s + n, 0);

  const APP_CHIPS: { label: string; icon: React.ComponentProps<typeof Ionicons>['name']; route: string; note: string; noteClass: string }[] = [
    { label: 'Leave',          icon: 'calendar-outline',         route: '/(tabs-lite)/applications/leave-application/leave-application/approver',         note: 'Pending',      noteClass: 'text-[#b7791f]' },
    { label: 'Edit Punch',     icon: 'create-outline',           route: '/(tabs-lite)/applications/edit-punch/approver',                                  note: 'Pending',      noteClass: 'text-[#b7791f]' },
    { label: 'Shift Change',   icon: 'time-outline',             route: '/(tabs-lite)/applications/shift-change/approver',                                note: 'Pending',      noteClass: 'text-[#b7791f]' },
    { label: 'Out Duty',       icon: 'navigate-outline',         route: '/(tabs-lite)/applications/out-duty-application/approver',                        note: 'Pending',      noteClass: 'text-[#d64545]' },
    { label: 'OT Apply',       icon: 'briefcase-outline',        route: '/(tabs-lite)/applications/ot-application/approver',                              note: 'Pending',      noteClass: 'text-[#1f6b3f]' },
    { label: 'Punch Apply',    icon: 'finger-print-outline',     route: '/(tabs-lite)/applications/punch-application/approver',                           note: 'Punch in/out', noteClass: 'text-[#b7791f]' },
    { label: 'Work From Home', icon: 'home-outline',             route: '/(tabs-lite)/applications/wfh-application/approver',                             note: 'Pending',      noteClass: 'text-[#b7791f]' },
    { label: 'Encashment',     icon: 'cash-outline',             route: '/(tabs-lite)/applications/encashment-application/approver',                      note: 'Pending',      noteClass: 'text-[#b7791f]' },
    { label: 'Comp Off',       icon: 'swap-horizontal-outline',  route: '/(tabs-lite)/applications/compoff-application/approver',                         note: 'Pending',      noteClass: 'text-[#b7791f]' },
  ];

  return (
    <View className="flex-1 bg-[#14213a]">
      <StatusBar barStyle="light-content" backgroundColor="#14213a" />

      {/* Header */}
      <SafeAreaView edges={["top"]} className="bg-[#14213a]">
        <View className="flex-row justify-between items-center px-4 pt-3 pb-2">
          <View>
            <Text className="text-white text-xl font-bold">Applications</Text>
            <Text className="text-[11px] text-[#aab4c8] mt-0.5">Kanchanbagh</Text>
          </View>
          <View className="flex-row items-center gap-4">
            <Pressable className="relative w-8 h-8 items-center justify-center" hitSlop={8} onPress={() => router.push('/(tabs-lite)/notifications' as any)}>
              <Ionicons name="notifications-outline" size={20} color="#fff" />
              <View className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-[#d64545] items-center justify-center border-2 border-[#14213a]">
                <Text className="text-[9px] font-bold text-white">3</Text>
              </View>
            </Pressable>
            <Pressable hitSlop={8} onPress={() => router.push('/(tabs-lite)/settings' as any)}>
              <Ionicons name="settings-outline" size={20} color="#fff" />
            </Pressable>
          </View>
        </View>

        {/* Tab switcher */}
        <View className="flex-row mx-4 mt-[10px] mb-12 bg-[#1d2c4a] rounded-xl p-1 gap-1">
          {(['mine', 'team'] as TabId[]).map((t) => {
            const active = tab === t;
            return (
              <Pressable
                key={t}
                onPress={() => setTab(t)}
                className={`flex-1 py-[10px] rounded-[9px] flex-row justify-center items-center gap-[6px] ${active ? 'bg-white' : 'bg-transparent'}`}
              >
                <Text className={`text-sm font-semibold ${active ? "text-[#14213a]" : "text-[#cfd6e4]"}`}>
                  {t === 'mine' ? 'My applications' : 'Team approvals'}
                </Text>
                {t === 'team' && teamCount > 0 && (
                  <View className="bg-[#d64545] rounded-[10px] min-w-[18px] h-[18px] px-1 items-center justify-center">
                    <Text className="text-[11px] font-bold text-white">{teamCount}</Text>
                  </View>
                )}
              </Pressable>
            );
          })}
        </View>
      </SafeAreaView>

      {/* Body */}
      {loading ? (
        <View className="flex-1 items-center justify-center bg-[#f3f5f9] rounded-tl-3xl rounded-tr-3xl -mt-10">
          <ActivityIndicator size="large" color="#1f6b3f" />
          <Text className="text-slate-500 text-[13px] font-medium mt-3.5">Loading your services…</Text>
        </View>
      ) : (
        <ScrollView
          className="flex-1 bg-[#f3f5f9] rounded-tl-3xl rounded-tr-3xl -mt-10"
          contentContainerStyle={{ paddingTop: 0, paddingBottom: insets.bottom + 100 }}
          showsVerticalScrollIndicator={false}
          overScrollMode="never"
          bounces={false}
          onScroll={handleMainScroll}
          scrollEventThrottle={300}
        >
          {tab === 'mine' && (
            <View>
              <View>
                <View className="absolute top-0 left-0 right-0 bottom-0 flex-col">
                  <View className="flex-1 bg-[#14213a]" />
                  <View className="flex-1 bg-[#f3f5f9]" />
                </View>
                <View className="pt-4 pb-4">
                  <LeaveBalanceCard onApply={() => { setLeaveMode('applier'); setLeavePopupVisible(true); }} />
                </View>
              </View>
              <View className="bg-[#f3f5f9]">
                <ActionCarousel onAction={() => {}} />
                {visibleApplier.length > 0 && (
                  <ServiceGrid
                    services={visibleApplier}
                    mode="applier"
                    getRoute={(svc) => {
                      if (svc.applierRoute === LEAVE_POPUP_ROUTE) return LEAVE_POPUP_ROUTE;
                      const sep = svc.applierRoute.includes('?') ? '&' : '?';
                      return `${svc.applierRoute}${sep}mode=applier`;
                    }}
                    onLeavePress={() => { setLeaveMode('applier'); setLeavePopupVisible(true); }}
                  />
                )}
                <MyRequestsSection
                  ref={myRequestsRef}
                  onSeeAll={() => router.push('/(tabs-lite)/applications/my-requests' as any)}
                />
              </View>
            </View>
          )}

          {tab === 'team' && (
            <View>
              <View>
                <View className="absolute top-0 left-0 right-0 bottom-0 flex-col">
                  <View className="flex-1 bg-[#14213a]" />
                  <View className="flex-1 bg-[#f3f5f9]" />
                </View>
                <View className="pt-4 pb-2 px-4">
                  <View className="bg-white rounded-2xl flex-row items-center px-4 py-4 gap-4">
                    <View className="min-w-[48px] h-12 px-3 rounded-xl bg-[#fdf3e1] items-center justify-center">
                      <Text className="text-[22px] font-bold text-[#d97706]">{teamCount}</Text>
                    </View>
                    <View>
                      <Text className="text-base font-bold text-[#1b2333]">Requests waiting for you</Text>
                      <Text className="text-xs text-[#7a8499] mt-0.5">Approve below, or open one application</Text>
                    </View>
                  </View>
                </View>
              </View>
              <View className="bg-[#f3f5f9]">
                {/* By Application chips */}
                <View className="mt-3 mb-1">
                  <View className="flex-row justify-between items-center mx-4 mb-2">
                    <Text className="text-[11px] font-bold tracking-widest text-slate-400 uppercase">By application</Text>
                    <Text className="text-xs text-slate-400">Tap to open</Text>
                  </View>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 10 }}>
                    {APP_CHIPS.map((chip) => {
                      const count = approverCounts[chip.label] ?? 0;
                      return (
                        <Pressable
                          key={chip.label}
                          onPress={() => router.push(chip.route as any)}
                          className="w-[120px] rounded-xl p-[10px] bg-white border border-[#e2e8f0] active:opacity-80"
                        >
                          <View className="flex-row justify-between items-center mb-2">
                            <ServiceIcon name={chip.label === 'Leave' ? 'Leave Application' : chip.label} size={32} />
                            <View className="min-w-[18px] h-[18px] px-1.5 rounded-full bg-[#d64545] items-center justify-center">
                              <Text className="text-[10px] font-bold text-white">{count}</Text>
                            </View>
                          </View>
                          <Text numberOfLines={1} className="text-[13px] font-bold text-[#1b2333] mb-0.5">{chip.label}</Text>
                          <Text className={`text-[11px] font-semibold ${chip.noteClass}`}>{chip.note}</Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                </View>

                <ApproverRequestsSection ref={approverRequestsRef} />
              </View>
            </View>
          )}
        </ScrollView>
      )}

      <LeaveTypePopup
        visible={leavePopupVisible}
        onClose={() => setLeavePopupVisible(false)}
        onShortDay={() => { setLeavePopupVisible(false); router.push(`/(tabs-lite)/applications/leave-application?application=leave&mode=${leaveMode}` as any); }}
        onLongDay={() => { setLeavePopupVisible(false); router.push(`/(tabs-lite)/applications/leave-application?application=special&mode=${leaveMode}` as any); }}
      />
    </View>
  );
}
