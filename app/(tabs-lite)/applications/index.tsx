import { useRolePermissions } from '@/hooks/api/useRolePermissions';
import { useCanAccess } from '@/hooks/auth/useScreenPermissions';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StatusBar, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

type ServiceDef = {
  title: string;
  approverTitle: string;
  icon: React.ComponentProps<typeof Ionicons>['name'];
  applierRoute: string;
  approverRoute: string;
};

type TabId = 'mine' | 'team';
type RequestStatus = 'pending' | 'approved' | 'rejected';
type FlagColor = 'red' | 'amber' | 'green';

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
  { title: 'Attendance', approverTitle: 'Attendance Approval', icon: 'today-outline', applierRoute: '/(tabs-lite)/attendance', approverRoute: '/(tabs-lite)/attendance' },
];

const ACTION_ITEMS = [
  { id: 'a1', tag: 'ACTION NEEDED', title: '1 missing punch on 05 Dec', desc: 'Punch out not recorded', btn: 'Fix now', icon: 'time-outline' as const },
  { id: 'a2', tag: 'ACTION NEEDED', title: 'Leave balance expiring', desc: 'Earned leaves lapse on 31 Dec', btn: 'Apply', icon: 'calendar-outline' as const },
  { id: 'a3', tag: 'INFO', title: 'Shift roster updated', desc: 'Review your shift for next week', btn: 'View', icon: 'swap-horizontal-outline' as const },
];

const LEAVE_BALANCE = [
  { label: 'Casual', value: '6' },
  { label: 'Sick', value: '4' },
  { label: 'Earned', value: '12' },
  { label: 'Comp off', value: '2' },
];

const MY_REQUESTS = [
  {
    id: 'r1', title: 'Casual Leave', icon: 'calendar-outline' as const,
    detail: '15–16 Dec · 2 days', applied: 'Applied 9 Dec', status: 'pending' as RequestStatus,
    from: '15 Dec 2024', to: '16 Dec 2024', duration: '2 days',
    reason: 'Personal work at home — need to be present for a family function.',
    appliedOn: '09 Dec 2024', leaveType: 'Casual Leave',
    context: { balance: '6 days remaining', teamOnLeave: 'None on those days', lastApproved: '18 days ago', policyNote: 'Max 3 consecutive casual days' },
  },
  {
    id: 'r2', title: 'Edit Punch', icon: 'create-outline' as const,
    detail: '05 Dec · Punch out 18:00', applied: 'Applied 6 Dec', status: 'pending' as RequestStatus,
    from: '05 Dec 2024', to: '05 Dec 2024', duration: '1 punch',
    reason: 'Forgot to punch out — was in a client call until 18:30, left building by 18:45.',
    appliedOn: '06 Dec 2024', leaveType: 'Punch Correction',
    context: { balance: '—', teamOnLeave: '—', lastApproved: '30 Nov (prev punch edit)', policyNote: 'Edit allowed within 7 days' },
  },
  {
    id: 'r3', title: 'OT Apply', icon: 'briefcase-outline' as const,
    detail: '30 Nov · 2 hours', applied: 'Applied 30 Nov', status: 'approved' as RequestStatus,
    from: '30 Nov 2024', to: '30 Nov 2024', duration: '2 hours',
    reason: 'Month-end payroll processing — stayed back to close all entries before cutoff.',
    appliedOn: '30 Nov 2024', leaveType: 'Overtime',
    context: { balance: '—', teamOnLeave: '—', lastApproved: 'Approved by Ramesh K on 01 Dec', policyNote: 'OT approved up to 4 hrs/day' },
  },
];

type TeamRequest = {
  id: number; name: string; emp: string; ago: string; type: string;
  icon: React.ComponentProps<typeof Ionicons>['name']; detail: string;
  flag?: string; flagColor?: FlagColor;
  role?: string; dept?: string;
  from?: string; to?: string; duration?: string; reason?: string; appliedOn?: string;
  context?: { balance: string; teamOnLeave: string; lastApproved: string; policyNote: string };
};

const INITIAL_TEAM_REQUESTS: TeamRequest[] = [
  {
    id: 1, name: 'Naveen T', emp: '10049', ago: '2 days ago', type: 'Out Duty',
    icon: 'navigate-outline', detail: '10 Dec · Site visit', flag: 'Tomorrow', flagColor: 'red',
    role: 'Field Engineer', dept: 'Operations',
    from: '10 Dec 2024', to: '10 Dec 2024', duration: '1 day',
    reason: 'Client site inspection at Whitefield plant — mandatory pre-commissioning check.',
    appliedOn: '08 Dec 2024',
    context: { balance: '—', teamOnLeave: '1 person (Kiran)', lastApproved: '3 weeks ago', policyNote: 'Site visit requires HOD signature' },
  },
  {
    id: 2, name: 'Kiran M', emp: '10038', ago: '4h ago', type: 'Leave',
    icon: 'calendar-outline', detail: 'Sick leave · 11 Dec · 1 day', flag: 'Starts in 2 days', flagColor: 'amber',
    role: 'QA Analyst', dept: 'Quality',
    from: '11 Dec 2024', to: '11 Dec 2024', duration: '1 day',
    reason: 'Medical appointment — routine checkup, doctor visit confirmed.',
    appliedOn: '10 Dec 2024',
    context: { balance: '4 sick days left', teamOnLeave: 'None', lastApproved: '10 days ago', policyNote: 'Sick leave: no prior approval needed' },
  },
  {
    id: 3, name: 'Ravi Kumar', emp: '10023', ago: '5h ago', type: 'Edit Punch',
    icon: 'create-outline', detail: '05 Dec · Punch out 18:00', flag: '4 days old', flagColor: 'amber',
    role: 'Production Lead', dept: 'Manufacturing',
    from: '05 Dec 2024', to: '05 Dec 2024', duration: '1 punch',
    reason: 'Missed punch-out — was attending shift briefing in conference room B, scanner was inaccessible.',
    appliedOn: '06 Dec 2024',
    context: { balance: '—', teamOnLeave: '—', lastApproved: '05 Nov (prev punch edit)', policyNote: 'Edit window closes in 3 days' },
  },
  {
    id: 4, name: 'Sharankumar', emp: '10010', ago: '2h ago', type: 'Leave',
    icon: 'calendar-outline', detail: 'Casual · 15–16 Dec · 2 days', flag: 'Starts in 6 days', flagColor: 'amber',
    role: 'HR Executive', dept: 'Human Resources',
    from: '15 Dec 2024', to: '16 Dec 2024', duration: '2 days',
    reason: 'Wedding in family — travelling to hometown.',
    appliedOn: '10 Dec 2024',
    context: { balance: '5 casual days left', teamOnLeave: '1 person (Meera)', lastApproved: '1 month ago', policyNote: 'Min 48h notice for planned leave ✓' },
  },
  {
    id: 5, name: 'Suresh P', emp: '10045', ago: 'Yesterday', type: 'Shift Change',
    icon: 'time-outline', detail: '15–21 Dec · Night shift', flag: 'Starts in 6 days', flagColor: 'amber',
    role: 'Shift Supervisor', dept: 'Manufacturing',
    from: '15 Dec 2024', to: '21 Dec 2024', duration: '7 days',
    reason: 'Swapping with Dinesh G who needs general shift that week due to family obligation.',
    appliedOn: '09 Dec 2024',
    context: { balance: '—', teamOnLeave: '—', lastApproved: 'Last change: Oct 2024', policyNote: 'Both parties must agree in writing' },
  },
  {
    id: 6, name: 'Anil Reddy', emp: '10031', ago: 'Yesterday', type: 'OT Apply',
    icon: 'briefcase-outline', detail: '08 Dec · 3 hours',
    role: 'Maintenance Tech', dept: 'Facilities',
    from: '08 Dec 2024', to: '08 Dec 2024', duration: '3 hours',
    reason: 'Emergency pump repair in cooling tower — critical to avoid production stoppage next morning.',
    appliedOn: '08 Dec 2024',
    context: { balance: '—', teamOnLeave: '—', lastApproved: '01 Dec (last OT)', policyNote: 'OT approved up to 4 hrs/day' },
  },
];

const CHIP_META: Record<string, { icon: React.ComponentProps<typeof Ionicons>['name']; note: string; textClass: string }> = {
  'Out Duty':    { icon: 'navigate-outline',  note: 'Tomorrow',   textClass: 'text-[#d64545]' },
  'Leave':       { icon: 'calendar-outline',  note: 'In 2 days',  textClass: 'text-[#b7791f]' },
  'Edit Punch':  { icon: 'create-outline',    note: '4 days old', textClass: 'text-[#b7791f]' },
  'Shift Change':{ icon: 'time-outline',      note: 'In 6 days',  textClass: 'text-[#b7791f]' },
  'OT Apply':    { icon: 'briefcase-outline', note: '08 Dec',     textClass: 'text-[#1f6b3f]' },
};
const CHIP_TYPES = Object.keys(CHIP_META);

/* ── Sub-components ── */

function LeaveBalanceCard({ onApply }: { onApply: () => void }) {
  return (
    <View className="bg-white rounded-2xl border border-slate-100 mx-4 overflow-hidden">
      <View className="flex-row justify-between items-center px-4 pt-3.5 pb-3">
        <Text className="text-sm font-semibold text-slate-800">Leave balance</Text>
        <Pressable onPress={onApply}>
          <Text className="text-[13px] font-semibold text-[#1f6b3f]">Apply leave ›</Text>
        </Pressable>
      </View>
      <View className="flex-row border-t border-slate-100">
        {LEAVE_BALANCE.map((item, idx) => (
          <View
            key={item.label}
            className={`flex-1 py-3 items-center ${idx < LEAVE_BALANCE.length - 1 ? "border-r border-[#f1f5f9]" : ""}`}
          >
            <Text className="text-base font-bold text-slate-800">{item.value}</Text>
            <Text className="text-[11px] text-slate-400 mt-0.5">{item.label}</Text>
          </View>
        ))}
      </View>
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
                  <View className="w-9 h-9 rounded-xl bg-[#e8f3ec] items-center justify-center">
                    <Ionicons name={svc.icon} size={18} color="#1f6b3f" />
                  </View>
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

/* ── Review Request Modal ── */

type MyRequestItem = typeof MY_REQUESTS[0];
type ReviewTarget =
  | { kind: 'mine'; data: MyRequestItem }
  | { kind: 'team'; data: TeamRequest };

function ReviewRequestModal({ target, onClose, onDecide }: {
  target: ReviewTarget | null;
  onClose: () => void;
  onDecide?: (id: number, approve: boolean, comment: string) => void;
}) {
  const insets = useSafeAreaInsets();
  const [comment, setComment] = useState('');
  const [commentError, setCommentError] = useState(false);
  const [decision, setDecision] = useState<'approved' | 'rejected' | null>(null);

  const isTeam = target?.kind === 'team';
  const teamData = (target && isTeam) ? (target.data as TeamRequest) : null;
  const mineData = (target && !isTeam) ? (target.data as MyRequestItem) : null;

  const title = teamData?.type ?? mineData?.title ?? '';
  const detail = teamData?.detail ?? mineData?.detail ?? '';
  const icon: React.ComponentProps<typeof Ionicons>['name'] = teamData?.icon ?? mineData?.icon ?? 'document-outline';
  const status = isTeam ? 'pending' : (mineData?.status ?? 'pending');
  const reason = teamData?.reason ?? mineData?.reason ?? '';
  const fromDate = teamData?.from ?? mineData?.from ?? '—';
  const toDate = teamData?.to ?? mineData?.to ?? '—';
  const duration = teamData?.duration ?? mineData?.duration ?? '—';
  const appliedOn = teamData?.appliedOn ?? (mineData?.applied ?? '').replace('Applied ', '');
  const ctx = teamData?.context ?? mineData?.context ?? null;
  const initials = teamData
    ? teamData.name.split(' ').map((w: string) => w[0]).join('').slice(0, 2).toUpperCase()
    : 'ME';

  const activeStatus: RequestStatus = decision ?? (status as RequestStatus);
  const statusCfg: Record<RequestStatus, { bg: string; text: string; label: string }> = {
    pending:  { bg: '#fdf3e1', text: '#d97706', label: 'Pending' },
    approved: { bg: '#e8f3ec', text: '#1f6b3f', label: 'Approved' },
    rejected: { bg: '#fdecec', text: '#c53030', label: 'Rejected' },
  };
  const sc = statusCfg[activeStatus];

  function handleClose() {
    setComment(''); setCommentError(false); setDecision(null); onClose();
  }

  function handleDecide(approve: boolean) {
    if (!approve && !comment.trim()) { setCommentError(true); return; }
    setDecision(approve ? 'approved' : 'rejected');
    if (isTeam && teamData && onDecide) onDecide(teamData.id, approve, comment.trim());
  }

  const ctxRows = isTeam
    ? [
        { label: 'Casual balance after this', value: ctx?.balance ?? '—' },
        { label: 'Team on leave these days',  value: ctx?.teamOnLeave ?? '—' },
        { label: 'Leave taken this year',     value: ctx?.lastApproved ?? '—' },
      ]
    : [
        { label: 'Balance / eligibility',     value: ctx?.balance ?? '—' },
        { label: 'Team on leave same period', value: ctx?.teamOnLeave ?? '—' },
        { label: 'Policy note',               value: ctx?.policyNote ?? '—' },
      ];

  return (
    <Modal visible={!!target} animationType="slide" presentationStyle="pageSheet" onRequestClose={handleClose}>
      <View style={{ flex: 1, backgroundColor: '#f3f5f9' }}>
        <StatusBar barStyle="light-content" backgroundColor="#14213a" />

        {/* ── HEADER with person inside (overlap trick) ── */}
        <SafeAreaView edges={["top"]} style={{ backgroundColor: '#14213a' }}>
          <View style={{ paddingHorizontal: 16, paddingTop: 14, paddingBottom: 56 }}>
            {/* Back + title row */}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Pressable hitSlop={12} onPress={handleClose}>
                <Ionicons name="arrow-back" size={22} color="#fff" />
              </Pressable>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 17, fontWeight: '700', color: '#fff' }}>
                  {isTeam ? 'Review request' : 'Request details'}
                </Text>
                <Text style={{ fontSize: 11, color: '#aab4c8', marginTop: 1 }}>
                  {title} · Applied {appliedOn}
                </Text>
              </View>
            </View>

            {/* Person row (team only) */}
            {isTeam && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 14 }}>
                <View style={{
                  width: 42, height: 42, borderRadius: 21,
                  backgroundColor: '#e8f3ec', borderWidth: 2, borderColor: 'rgba(255,255,255,0.15)',
                  alignItems: 'center', justifyContent: 'center',
                }}>
                  <Text style={{ fontSize: 14, fontWeight: '700', color: '#1f6b3f' }}>{initials}</Text>
                </View>
                <View>
                  <Text style={{ fontSize: 16, fontWeight: '700', color: '#fff' }}>{teamData?.name}</Text>
                  <Text style={{ fontSize: 11, color: '#aab4c8', marginTop: 2 }}>
                    ID {teamData?.emp} · {teamData?.role ?? 'Employee'}{' '}
                    <Text style={{ color: '#8fb8ff' }}>· {teamData?.dept ?? ''}</Text>
                  </Text>
                </View>
              </View>
            )}
          </View>
        </SafeAreaView>

        <ScrollView
          style={{ flex: 1, marginTop: -40 }}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 110 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* ── SUMMARY CARD ── */}
          <View style={{ backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: '#e7eaf0', padding: 16, marginBottom: 4 }}>
            {/* Top row: icon + title + status badge */}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ width: 40, height: 40, borderRadius: 10, backgroundColor: '#e8f3ec', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <Ionicons name={icon} size={19} color="#1f6b3f" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 15, fontWeight: '700', color: '#1b2333' }}>{title}</Text>
                <Text style={{ fontSize: 12, color: '#7a8499' }}>{detail}</Text>
              </View>
              <View style={{ backgroundColor: sc.bg, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 }}>
                <Text style={{ fontSize: 11, fontWeight: '600', color: sc.text }}>{sc.label}</Text>
              </View>
            </View>

            {/* Dates grid */}
            <View style={{ flexDirection: 'row', borderTopWidth: 1, borderTopColor: '#e7eaf0', marginTop: 14, paddingTop: 12 }}>
              {[{ label: 'From', value: fromDate }, { label: 'To', value: toDate }, { label: 'Total', value: duration }].map((item, i) => (
                <View key={i} style={{ flex: 1, paddingLeft: i > 0 ? 12 : 0, borderLeftWidth: i > 0 ? 1 : 0, borderLeftColor: '#e7eaf0' }}>
                  <Text style={{ fontSize: 11, color: '#7a8499', marginBottom: 3 }}>{item.label}</Text>
                  <Text style={{ fontSize: 14, fontWeight: '700', color: '#1b2333' }}>{item.value}</Text>
                </View>
              ))}
            </View>

            {/* Reason */}
            {reason ? (
              <View style={{ backgroundColor: '#f3f5f9', borderRadius: 10, padding: 10, marginTop: 12 }}>
                <Text style={{ fontSize: 11, color: '#7a8499', marginBottom: 2 }}>Reason</Text>
                <Text style={{ fontSize: 13, fontWeight: '600', color: '#1b2333', lineHeight: 19 }}>{reason}</Text>
              </View>
            ) : null}
          </View>

          {/* ── BEFORE YOU DECIDE / REQUEST INFO ── */}
          <Text style={{ fontSize: 11, fontWeight: '700', letterSpacing: 0.6, color: '#7a8499', textTransform: 'uppercase', marginTop: 22, marginBottom: 10, marginHorizontal: 2 }}>
            {isTeam ? 'Before you decide' : 'Request info'}
          </Text>
          <View style={{ backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: '#e7eaf0' }}>
            {ctxRows.map((row, i) => (
              <View key={i} style={{
                flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
                paddingVertical: 13, paddingHorizontal: 16, gap: 16,
                borderBottomWidth: i < ctxRows.length - 1 ? 1 : 0, borderBottomColor: '#e7eaf0',
              }}>
                <Text style={{ fontSize: 13, color: '#7a8499', flex: 1 }}>{row.label}</Text>
                <Text style={{ fontSize: 13, fontWeight: '600', color: '#1b2333', textAlign: 'right', flexShrink: 1 }}>{row.value}</Text>
              </View>
            ))}
          </View>

          {/* ── STATUS TIMELINE ── */}
          <Text style={{ fontSize: 11, fontWeight: '700', letterSpacing: 0.6, color: '#7a8499', textTransform: 'uppercase', marginTop: 22, marginBottom: 10, marginHorizontal: 2 }}>
            Status
          </Text>
          <View style={{ backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: '#e7eaf0', padding: 16 }}>
            {/* Step 1: Submitted */}
            <View style={{ flexDirection: 'row', gap: 14 }}>
              <View style={{ alignItems: 'center', width: 26 }}>
                <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: '#1f6b3f', alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name="checkmark" size={15} color="#fff" />
                </View>
                <View style={{ width: 2, flex: 1, backgroundColor: decision ? '#1f6b3f' : '#d1fae5', marginTop: 4, minHeight: 28 }} />
              </View>
              <View style={{ flex: 1, paddingBottom: 20 }}>
                <Text style={{ fontSize: 14, fontWeight: '600', color: '#1b2333' }}>Submitted</Text>
                <Text style={{ fontSize: 12, color: '#7a8499', marginTop: 2 }}>{appliedOn} · 09:30 AM</Text>
              </View>
            </View>

            {/* Step 2: Manager approval */}
            <View style={{ flexDirection: 'row', gap: 14 }}>
              <View style={{ alignItems: 'center', width: 26 }}>
                {decision ? (
                  <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: decision === 'approved' ? '#1f6b3f' : '#c53030', alignItems: 'center', justifyContent: 'center' }}>
                    <Ionicons name={decision === 'approved' ? 'checkmark' : 'close'} size={15} color="#fff" />
                  </View>
                ) : (
                  <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: '#fdf3e1', borderWidth: 2, borderColor: '#d97706', alignItems: 'center', justifyContent: 'center' }}>
                    <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: '#d97706' }} />
                  </View>
                )}
                <View style={{ width: 2, flex: 1, backgroundColor: decision ? (decision === 'approved' ? '#1f6b3f' : '#c53030') : '#e7eaf0', marginTop: 4, minHeight: 28 }} />
              </View>
              <View style={{ flex: 1, paddingBottom: 20 }}>
                <Text style={{ fontSize: 14, fontWeight: '600', color: '#1b2333' }}>Manager approval</Text>
                <Text style={{ fontSize: 12, color: decision ? (decision === 'approved' ? '#1f6b3f' : '#c53030') : '#d97706', marginTop: 2 }}>
                  {decision === 'approved' ? 'Approved just now' : decision === 'rejected' ? 'Rejected just now' : (isTeam ? 'Waiting for you' : 'Waiting for [Manager name]')}
                </Text>
              </View>
            </View>

            {/* Step 3: Final status */}
            <View style={{ flexDirection: 'row', gap: 14 }}>
              <View style={{ alignItems: 'center', width: 26 }}>
                {decision ? (
                  <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: decision === 'approved' ? '#1f6b3f' : '#c53030', alignItems: 'center', justifyContent: 'center' }}>
                    <Ionicons name={decision === 'approved' ? 'checkmark' : 'close'} size={15} color="#fff" />
                  </View>
                ) : (
                  <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: '#f3f5f9', borderWidth: 2, borderColor: '#d4d9e2', alignItems: 'center', justifyContent: 'center' }}>
                    <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: '#d4d9e2' }} />
                  </View>
                )}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 14, fontWeight: '600', color: decision ? '#1b2333' : '#9ca3af' }}>Final status</Text>
                <Text style={{ fontSize: 12, color: decision ? '#7a8499' : '#9ca3af', marginTop: 2 }}>
                  {decision === 'approved' ? 'Request fulfilled' : decision === 'rejected' ? 'Request closed' : 'You will be notified'}
                </Text>
              </View>
            </View>
          </View>

          {/* ── COMMENT (team approver only, before decision) ── */}
          {isTeam && !decision && (
            <View>
              <Text style={{ fontSize: 11, fontWeight: '700', letterSpacing: 0.6, color: '#7a8499', textTransform: 'uppercase', marginTop: 22, marginBottom: 10, marginHorizontal: 2 }}>
                Comment
              </Text>
              <TextInput
                value={comment}
                onChangeText={(t) => { setComment(t); if (t.trim()) setCommentError(false); }}
                placeholder="Add a comment (needed to reject)"
                placeholderTextColor="#b0b8c8"
                multiline
                style={{
                  borderWidth: 1, borderColor: commentError ? '#c53030' : '#e7eaf0',
                  borderRadius: 12, padding: 14, fontSize: 13, color: '#1b2333',
                  backgroundColor: commentError ? '#fffafa' : '#fff',
                  textAlignVertical: 'top', minHeight: 76,
                }}
              />
              {commentError && (
                <Text style={{ fontSize: 12, color: '#c53030', marginTop: 6 }}>
                  Please add a comment before rejecting.
                </Text>
              )}
            </View>
          )}

          {/* ── RESULT BANNER (after decision) ── */}
          {decision && (
            <View style={{
              flexDirection: 'row', alignItems: 'center', gap: 10,
              backgroundColor: decision === 'approved' ? '#e8f3ec' : '#fdecec',
              borderRadius: 12, padding: 14, marginTop: 16,
            }}>
              <Ionicons
                name={decision === 'approved' ? 'checkmark-circle' : 'close-circle'}
                size={22}
                color={decision === 'approved' ? '#1f6b3f' : '#c53030'}
              />
              <Text style={{ fontSize: 13, fontWeight: '600', color: decision === 'approved' ? '#1f6b3f' : '#c53030', flex: 1 }}>
                {decision === 'approved'
                  ? `You approved ${teamData?.name ?? 'this'}'s ${title.toLowerCase()}.`
                  : `You rejected ${teamData?.name ?? 'this'}'s ${title.toLowerCase()}.`}
              </Text>
            </View>
          )}
        </ScrollView>

        {/* ── FOOTER ── */}
        <SafeAreaView edges={["bottom"]} style={{ backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: '#e7eaf0' }}>
          <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingVertical: 12 }}>
            {decision ? (
              <TouchableOpacity onPress={handleClose} style={{ flex: 1, paddingVertical: 14, borderRadius: 12, backgroundColor: '#14213a', alignItems: 'center' }}>
                <Text style={{ fontSize: 14, fontWeight: '600', color: '#fff' }}>Done</Text>
              </TouchableOpacity>
            ) : isTeam ? (
              <>
                <TouchableOpacity onPress={() => handleDecide(false)} style={{ flex: 1, paddingVertical: 14, borderRadius: 12, borderWidth: 1.5, borderColor: '#f1c0c0', alignItems: 'center' }}>
                  <Text style={{ fontSize: 14, fontWeight: '600', color: '#c53030' }}>Reject</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => handleDecide(true)} style={{ flex: 1, paddingVertical: 14, borderRadius: 12, backgroundColor: '#1f6b3f', alignItems: 'center' }}>
                  <Text style={{ fontSize: 14, fontWeight: '600', color: '#fff' }}>Approve</Text>
                </TouchableOpacity>
              </>
            ) : (
              <TouchableOpacity onPress={handleClose} style={{ flex: 1, paddingVertical: 14, borderRadius: 12, backgroundColor: '#14213a', alignItems: 'center' }}>
                <Text style={{ fontSize: 14, fontWeight: '600', color: '#fff' }}>Close</Text>
              </TouchableOpacity>
            )}
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

function MyRequestsList({ onPress }: { onPress: (item: MyRequestItem) => void }) {
  const pendingCount = MY_REQUESTS.filter((r) => r.status === 'pending').length;
  return (
    <View>
      <View className="flex-row justify-between items-center mx-4 mt-5 mb-2.5">
        <View className="flex-row items-center gap-2">
          <Text className="text-[11px] font-bold tracking-widest text-slate-400 uppercase">My requests</Text>
          {pendingCount > 0 && (
            <View className="bg-[#fdf3e1] px-2 py-0.5 rounded-full">
              <Text className="text-[11px] font-semibold text-[#b7791f]">{pendingCount} pending</Text>
            </View>
          )}
        </View>
        <Pressable><Text className="text-xs font-semibold text-slate-700">See all</Text></Pressable>
      </View>
      <View className="mx-4 bg-white rounded-2xl border border-slate-100 overflow-hidden">
        {MY_REQUESTS.map((r, idx) => (
          <Pressable
            key={r.id}
            onPress={() => onPress(r)}
            className={`flex-row items-center gap-3 px-3.5 py-3 active:bg-[#f7f9fc] ${idx > 0 ? "border-t border-[#f1f5f9]" : ""}`}
          >
            <View className="w-9 h-9 rounded-xl bg-[#e8f3ec] items-center justify-center">
              <Ionicons name={r.icon} size={17} color="#1f6b3f" />
            </View>
            <View className="flex-1 min-w-0">
              <Text className="text-sm font-semibold text-slate-800">{r.title}</Text>
              <Text className="text-xs text-slate-400">{r.detail}</Text>
              <Text className="text-[10px] text-slate-300 mt-0.5">{r.applied}</Text>
            </View>
            <View className={`rounded-full px-2.5 py-1 ${r.status === 'approved' ? "bg-[#e8f3ec]" : "bg-[#fdf3e1]"}`}>
              <Text className={`text-[11px] font-semibold ${r.status === 'approved' ? "text-[#1f6b3f]" : "text-[#b7791f]"}`}>
                ● {r.status === 'approved' ? 'Approved' : 'Pending'}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={15} color="#94a3b8" />
          </Pressable>
        ))}
      </View>
    </View>
  );
}

function TeamApprovalsView({ requests, onDecide, onReview }: { requests: TeamRequest[]; onDecide: (id: number, approve: boolean) => void; onReview: (r: TeamRequest) => void }) {
  const [selectedType, setSelectedType] = useState<string | null>(null);
  const [query, setQuery] = useState('');

  const typeCounts: Record<string, number> = {};
  requests.forEach((r) => { typeCounts[r.type] = (typeCounts[r.type] || 0) + 1; });

  const filtered = requests.filter(
    (r) => (!selectedType || r.type === selectedType) && (r.name + r.emp + r.type).toLowerCase().includes(query.toLowerCase()),
  );

  if (selectedType && !requests.some((r) => r.type === selectedType)) setSelectedType(null);

  const flagBgClass: Record<FlagColor, string>   = { red: 'bg-[#fdecec]', amber: 'bg-[#fdf3e1]', green: 'bg-[#e8f3ec]' };
  const flagTextClass: Record<FlagColor, string> = { red: 'text-[#d64545]', amber: 'text-[#b7791f]', green: 'text-[#1f6b3f]' };

  return (
    <View>
      <View className="mt-4 mb-1">
        <View className="flex-row justify-between items-center mx-4 mb-2">
          <Text className="text-[11px] font-bold tracking-widest text-slate-400 uppercase">By application</Text>
          <Text className="text-xs text-slate-400">Tap to filter</Text>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 10 }}>
          {CHIP_TYPES.filter((t) => typeCounts[t]).map((type) => {
            const active = selectedType === type;
            const meta = CHIP_META[type];
            return (
              <Pressable
                key={type}
                onPress={() => setSelectedType(active ? null : type)}
                className={`min-w-[92px] rounded-xl p-[10px] ${active ? "bg-[#e8f3ec] border-2 border-[#1f6b3f]" : "bg-white border border-[#e2e8f0]"}`}
              >
                <View className="flex-row justify-between items-center mb-2">
                  <View className={`w-[30px] h-[30px] rounded-lg items-center justify-center ${active ? "bg-[#c8e6d4]" : "bg-[#e8f3ec]"}`}>
                    <Ionicons name={meta.icon} size={16} color="#1f6b3f" />
                  </View>
                  <View className="w-[18px] h-[18px] rounded-[9px] bg-[#d64545] items-center justify-center">
                    <Text className="text-[10px] font-bold text-white">{typeCounts[type]}</Text>
                  </View>
                </View>
                <Text className={`text-[13px] font-bold mb-0.5 ${active ? "text-[#1f6b3f]" : "text-[#1b2333]"}`}>{type}</Text>
                <Text className={`text-[11px] font-semibold ${meta.textClass}`}>{meta.note}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <View className="flex-row justify-between items-center mx-4 mt-4 mb-2.5">
        <Text className="text-[11px] font-bold tracking-widest text-slate-400 uppercase">
          {selectedType ? `${selectedType}` : 'All requests'} · {filtered.length}
        </Text>
        <Text className="text-xs text-slate-400">Most urgent first</Text>
      </View>

      <View className="flex-row items-center bg-white border border-slate-200 rounded-xl mx-4 mb-3 px-3.5 py-2.5 gap-2">
        <Ionicons name="search-outline" size={16} color="#94a3b8" />
        <TextInput className="flex-1 text-sm text-slate-700" placeholder="Search name, ID or application" placeholderTextColor="#94a3b8" value={query} onChangeText={setQuery} />
      </View>

      {filtered.length === 0 ? (
        <Text className="text-center text-slate-400 text-sm py-8">No requests waiting 🎉</Text>
      ) : (
        <View className="mx-4 gap-3">
          {filtered.map((r) => {
            const initials = r.name.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase();
            return (
              <Pressable key={r.id} onPress={() => onReview(r)} className="bg-white rounded-2xl border border-slate-100 p-3.5 active:opacity-90">
                <View className="flex-row items-center gap-2.5">
                  <View className="w-9 h-9 rounded-full bg-[#e8f3ec] items-center justify-center">
                    <Text className="text-[13px] font-bold text-[#1f6b3f]">{initials}</Text>
                  </View>
                  <View className="flex-1 min-w-0">
                    <Text className="text-sm font-bold text-slate-800">{r.name}</Text>
                    <Text className="text-[11px] text-slate-400">ID {r.emp} · {r.ago}</Text>
                  </View>
                  <View className="flex-row items-center gap-1 border border-[#cfe3d6] bg-[#e8f3ec] rounded-full px-2.5 py-1">
                    <Ionicons name={r.icon} size={12} color="#1f6b3f" />
                    <Text className="text-[11px] font-semibold text-[#1f6b3f]">{r.type}</Text>
                  </View>
                </View>
                <View className="flex-row items-center gap-2.5 mt-3 pt-3 border-t border-[#f1f5f9]">
                  <View className="flex-1">
                    <Text className="text-[13px] text-slate-700">{r.detail}</Text>
                    {r.flag && (
                      <View className={`self-start mt-1 px-1.5 py-0.5 rounded ${flagBgClass[r.flagColor!]}`}>
                        <Text className={`text-[11px] font-semibold ${flagTextClass[r.flagColor!]}`}>{r.flag}</Text>
                      </View>
                    )}
                  </View>
                  <Pressable className="w-10 h-10 rounded-full bg-[#fdecec] items-center justify-center active:opacity-70" onPress={(e) => { e.stopPropagation?.(); onDecide(r.id, false); }}>
                    <Ionicons name="close" size={18} color="#d64545" />
                  </Pressable>
                  <Pressable className="w-10 h-10 rounded-full bg-[#1f6b3f] items-center justify-center active:opacity-70" onPress={(e) => { e.stopPropagation?.(); onDecide(r.id, true); }}>
                    <Ionicons name="checkmark" size={18} color="#fff" />
                  </Pressable>
                </View>
              </Pressable>
            );
          })}
        </View>
      )}

      <View className="mx-4 mt-4 bg-[#eef3fd] rounded-xl p-3 flex-row gap-2 items-start">
        <Ionicons name="information-circle-outline" size={16} color="#3b5bdb" style={{ marginTop: 1 }} />
        <Text className="flex-1 text-xs text-[#3a4766] leading-5">
          Your own requests are not shown here. They go to your manager for approval.
        </Text>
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
  const a10 = useCanAccess('attendance', 'attendance');

  const b0  = useCanAccess('applicationApprover', 'leave');
  const b1  = useCanAccess('applicationApprover', 'specialLeave');
  const b2  = useCanAccess('applicationApprover', 'editPunchApplication');
  const b3  = useCanAccess('applicationApprover', 'shiftChange');
  const b4  = useCanAccess('applicationApprover', 'outDuty');
  const b5  = useCanAccess('applicationApprover', 'overtime');
  const b6  = useCanAccess('applicationApprover', 'wfh');
  const b7  = useCanAccess('applicationApprover', 'punch');
  const b8  = useCanAccess('applicationApprover', 'encashment');
  const b9  = useCanAccess('applicationApprover', 'compOff');
  const b10 = useCanAccess('applicationApprover', 'attendance');

  const applierFlags  = [a0 || a1, a2, a3, a4, a5, a6, a7, a8, a9, a10];
  const approverFlags = [b0 || b1, b2, b3, b4, b5, b6, b7, b8, b9, b10];

  const visibleApplier  = loading ? [] : SERVICES.filter((_, i) => applierFlags[i]);
  const visibleApprover = loading ? [] : SERVICES.filter((_, i) => approverFlags[i]);

  const [tab, setTab] = useState<TabId>('mine');
  const [leavePopupVisible, setLeavePopupVisible] = useState(false);
  const [leaveMode, setLeaveMode] = useState<'applier' | 'approver'>('applier');
  const [teamRequests, setTeamRequests] = useState<TeamRequest[]>(INITIAL_TEAM_REQUESTS);
  const [reviewTarget, setReviewTarget] = useState<ReviewTarget | null>(null);

  const teamCount = teamRequests.length;

  function handleDecide(id: number, _approve: boolean) {
    setTeamRequests((prev) => prev.filter((x) => x.id !== id));
  }

  function handleReviewDecide(id: number, approve: boolean, _comment: string) {
    if (approve) {
      setTeamRequests((prev) => prev.filter((x) => x.id !== id));
    }
  }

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
                <MyRequestsList onPress={(item) => setReviewTarget({ kind: 'mine', data: item })} />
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
                <View className="pt-4 pb-4 px-4">
                  <View className="bg-white rounded-2xl flex-row items-center px-4 py-4 gap-4">
                    <View className="w-12 h-12 rounded-xl bg-[#fdf3e1] items-center justify-center">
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
                {visibleApprover.length > 0 && (
                  <View className="mt-4 mb-1">
                    <View className="flex-row justify-between items-center mx-4 mb-2">
                      <Text className="text-[11px] font-bold tracking-widest text-slate-400 uppercase">Approval services</Text>
                    </View>
                    <ServiceGrid
                      services={visibleApprover}
                      mode="approver"
                      getRoute={(svc) => {
                        if (svc.approverRoute === LEAVE_POPUP_ROUTE) return LEAVE_POPUP_ROUTE;
                        const sep = svc.approverRoute.includes('?') ? '&' : '?';
                        return `${svc.approverRoute}${sep}mode=approver`;
                      }}
                      onLeavePress={() => { setLeaveMode('approver'); setLeavePopupVisible(true); }}
                    />
                    <View className="h-px bg-slate-200 mx-4 mt-5" />
                  </View>
                )}
                <TeamApprovalsView
                  requests={teamRequests}
                  onDecide={handleDecide}
                  onReview={(r) => setReviewTarget({ kind: 'team', data: r })}
                />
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

      <ReviewRequestModal
        target={reviewTarget}
        onClose={() => setReviewTarget(null)}
        onDecide={(id, approve, comment) => {
          handleReviewDecide(id, approve, comment);
        }}
      />
    </View>
  );
}
