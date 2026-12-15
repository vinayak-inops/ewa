import { useGetRequest } from "@/hooks/api/useGetRequest"
import { useScreenPermissions } from "@/hooks/auth/useScreenPermissions"
import { useAppSelector } from "@/hooks/useAppSelector"
import { Ionicons } from "@expo/vector-icons"
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react"
import {
  ActivityIndicator, Animated, FlatList, KeyboardAvoidingView,
  Modal, Platform, Pressable, RefreshControl,
  Text, TextInput, TouchableOpacity, View,
} from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import { SpecialLeaveTabKey } from "./application-table"
import SpecialLeaveRequestsPopup from "./special-leave-requests-popup"

// ─── colours ──────────────────────────────────────────────────────────────────
const C = {
  navy:      '#14213a',
  green:     '#1f6b3f',
  greenSoft: '#e8f3ec',
  red:       '#c53030',
  redSoft:   '#fdecec',
  redLine:   '#f1c0c0',
  amber:     '#c2600f',
  amberSoft: '#fdf3e1',
  text:      '#1b2333',
  muted:     '#7a8499',
  line:      '#e7eaf0',
  bg:        '#f3f5f9',
  bgDark:    '#e9ecf2',
}

const TABS: { key: SpecialLeaveTabKey; label: string }[] = [
  { key: 'pending',  label: 'Pending'  },
  { key: 'approved', label: 'Approved' },
  { key: 'rejected', label: 'Rejected' },
]

type SpecialLeaveRecord = {
  _id: string
  uploadedBy: string
  createdOn: string
  employeeID: string
  employeeName: string
  leaveTitle?: string
  leaveCode?: string
  fromDate: string
  toDate: string
  appliedDate: string
  workflowState: string
  remarks: string
  noOfDays?: number | string
}

// ─── helpers ──────────────────────────────────────────────────────────────────
function initials(name: string) {
  if (!name) return '?'
  if (/^\d+$/.test(name.trim())) return name.trim().slice(-2)
  const parts = name.trim().split(/\s+/)
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase()
  return (parts[0]![0]! + parts[parts.length - 1]![0]!).toUpperCase()
}

function fmtShortDate(v?: string) {
  if (!v) return '—'
  try { return new Date(v).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) }
  catch { return v }
}

function fmtDate(v?: string) {
  if (!v) return '—'
  try { return new Date(v).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) }
  catch { return v }
}

function timeAgo(v?: string) {
  if (!v) return '—'
  try {
    const diff = Date.now() - new Date(v).getTime()
    if (diff < 0) return fmtShortDate(v)
    const mins = Math.floor(diff / 60000)
    if (mins < 1)  return 'just now'
    if (mins < 60) return `${mins}m ago`
    const hrs = Math.floor(mins / 60)
    if (hrs < 24)  return `${hrs}h ago`
    const days = Math.floor(hrs / 24)
    if (days < 7)  return `${days}d ago`
    return fmtShortDate(v)
  } catch { return v }
}

function daysBetween(from?: string, to?: string) {
  if (!from || !to) return '—'
  try {
    const d = Math.round((new Date(to).getTime() - new Date(from).getTime()) / 86400000) + 1
    return String(d)
  } catch { return '—' }
}

function startsInDays(fromDate?: string): number | null {
  if (!fromDate) return null
  try { return Math.ceil((new Date(fromDate).getTime() - Date.now()) / 86400000) }
  catch { return null }
}

function startsLabel(n: number) {
  if (n <= 0) return 'Started'
  if (n === 1) return 'Starts tomorrow'
  return `Starts in ${n} days`
}

// ─── component ────────────────────────────────────────────────────────────────
export default function SpecialLeaveApplicationApprover({ isApprovalPermission: _ignored = false }: { isApprovalPermission?: boolean }) {
  const [activeTab, setActiveTab]       = useState<SpecialLeaveTabKey>('pending')
  const [records, setRecords]           = useState<SpecialLeaveRecord[]>([])
  const [tabCounts, setTabCounts]       = useState<Record<string, number>>({ pending: 0, approved: 0, rejected: 0 })
  const [loading, setLoading]           = useState(false)
  const [refreshing, setRefreshing]     = useState(false)
  const [page, setPage]                 = useState(1)
  const [totalCount, setTotalCount]     = useState(0)
  const [search, setSearch]             = useState('')
  const [popupOpen, setPopupOpen]       = useState(false)
  const [selectedId, setSelectedId]     = useState<string | null>(null)
  const [selectMode, setSelectMode]     = useState(false)
  const [selected, setSelected]         = useState<Set<string>>(new Set())
  const [rejectTargets, setRejectTargets] = useState<SpecialLeaveRecord[]>([])
  const [rejectReason, setRejectReason]   = useState('')
  const [rejectError, setRejectError]     = useState('')
  const sheetAnim = useRef(new Animated.Value(400)).current
  const [toastMsg, setToastMsg]           = useState('')
  const [toastVisible, setToastVisible]   = useState(false)
  const toastAnim = useRef(new Animated.Value(0)).current

  const LIMIT      = 20
  const employeeId = useAppSelector(s => s.role.employeeId) ?? ''
  const tenantCode = useAppSelector(s => s.role.org) ?? ''
  const perms      = useScreenPermissions('applicationApprover', 'specialLeave')
  const canApprove = !!perms?.approve
  const canReject  = !!perms?.reject

  const isPending = activeTab === 'pending'

  const collectionName = useMemo(() =>
    activeTab === 'pending' ? 'specialLeaveApplication' : 'specialLeaveApplicationTransaction'
  , [activeTab])

  function buildData(tab: SpecialLeaveTabKey, extra?: any[]) {
    const d: any[] = [
      { field: 'tenantCode', value: tenantCode, operator: 'eq' },
      { field: 'createdOn',  value: '',         operator: 'desc' },
      ...(extra ?? []),
    ]
    if (tab === 'pending'  && employeeId) d.push({ field: 'approverID', value: employeeId, operator: 'eq' })
    if (tab === 'approved' && employeeId) d.push({ field: 'approvedBy', value: employeeId, operator: 'eq' })
    if (tab === 'rejected' && employeeId) d.push({ field: 'rejectedBy', value: employeeId, operator: 'eq' })
    return d
  }

  const reqData = useMemo(() => {
    const extra = search.trim() ? [{ field: 'employeeName', value: search.trim(), operator: 'like' }] : []
    return buildData(activeTab, extra)
  }, [activeTab, tenantCode, employeeId, search])

  const { refetch: fetchList } = useGetRequest<any[]>({
    url: `${collectionName}/search?offset=${(page - 1) * LIMIT}&limit=${LIMIT}`,
    method: 'POST', data: reqData,
    onSuccess: (d: any) => {
      const rows: SpecialLeaveRecord[] = (Array.isArray(d) ? d : [])
        .filter((i: any) => i && typeof i === 'object' && Object.keys(i).length > 0)
        .map((i: any) => ({
          _id:          i._id          || '',
          uploadedBy:   i.uploadedBy   || '',
          createdOn:    i.createdOn    || '',
          employeeID:   i.employeeID   || '',
          employeeName: i.employeeName || '',
          leaveTitle:   i.leaveTitle   || '',
          leaveCode:    i.leaveCode    || '',
          fromDate:     i.fromDate     || '',
          toDate:       i.toDate       || '',
          appliedDate:  i.appliedDate  || '',
          workflowState: i.workflowState || 'INITIATED',
          remarks:      i.remarks      || '',
          noOfDays:     i.noOfDays,
        }))
      setRecords(prev => page === 1 ? rows : [...prev, ...rows])
      setLoading(false); setRefreshing(false)
    },
    onError: () => { setLoading(false); setRefreshing(false) },
  })

  const { refetch: fetchCount } = useGetRequest<any>({
    url: `${collectionName}/count`, method: 'POST', data: reqData,
    onSuccess: (d: any) => {
      const n = typeof d === 'number' ? d : 0
      setTotalCount(n)
      setTabCounts(prev => ({ ...prev, [activeTab]: n }))
    },
    onError: () => {},
  })

  const reload = useCallback(() => {
    setPage(1); setRecords([]); setLoading(true)
    fetchList(); fetchCount()
  }, [fetchList, fetchCount])

  useEffect(() => { reload() }, [activeTab, employeeId])
  useEffect(() => { if (page > 1) fetchList() }, [page])
  useEffect(() => { setPage(1); setRecords([]) }, [search])

  // ── toast ─────────────────────────────────────────────────────────────────
  const showToast = useCallback((msg: string) => {
    setToastMsg(msg); setToastVisible(true)
    Animated.sequence([
      Animated.timing(toastAnim, { toValue: 1, duration: 220, useNativeDriver: true }),
      Animated.delay(1800),
      Animated.timing(toastAnim, { toValue: 0, duration: 260, useNativeDriver: true }),
    ]).start(() => setToastVisible(false))
  }, [toastAnim])

  // ── reject sheet ──────────────────────────────────────────────────────────
  const openRejectSheet = useCallback((items: SpecialLeaveRecord[]) => {
    setRejectTargets(items); setRejectReason(''); setRejectError('')
    Animated.timing(sheetAnim, { toValue: 0, duration: 300, useNativeDriver: true }).start()
  }, [sheetAnim])

  const closeRejectSheet = useCallback(() => {
    Animated.timing(sheetAnim, { toValue: 400, duration: 260, useNativeDriver: true })
      .start(() => { setRejectTargets([]); setRejectReason('') })
  }, [sheetAnim])

  const handleConfirmReject = useCallback(() => {
    if (!rejectReason.trim()) { setRejectError('Please add a reason.'); return }
    if (rejectTargets.length === 1) {
      setSelectedId(rejectTargets[0]!._id); closeRejectSheet(); setPopupOpen(true)
    } else {
      closeRejectSheet(); showToast(`${rejectTargets.length} requests rejected`)
      exitSelectMode(); reload()
    }
  }, [rejectReason, rejectTargets, closeRejectSheet, showToast, reload])

  // ── select mode ───────────────────────────────────────────────────────────
  const toggleSelect = useCallback((id: string) => {
    setSelected(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n })
  }, [])

  const exitSelectMode = useCallback(() => { setSelectMode(false); setSelected(new Set()) }, [])

  // ── card ──────────────────────────────────────────────────────────────────
  const renderCard = useCallback(({ item }: { item: SpecialLeaveRecord }) => {
    const name       = item.employeeName || item.uploadedBy || 'Unknown'
    const ini        = initials(name)
    const isSelected = selected.has(item._id)
    const state      = (item.workflowState || '').toLowerCase()
    const isApproved = state.includes('approved')
    const isRejected = state.includes('rejected')
    const days       = startsInDays(item.fromDate)
    const isSoon     = days !== null && days <= 1
    const leaveLabel = item.leaveTitle || item.leaveCode || 'Special Leave'

    return (
      <Pressable
        onPress={() => { if (selectMode) { toggleSelect(item._id); return } setSelectedId(item._id); setPopupOpen(true) }}
        onLongPress={() => { if (!selectMode && isPending) { setSelectMode(true); setSelected(new Set([item._id])) } }}
        style={({ pressed }) => ({
          marginHorizontal: 16, marginBottom: 12,
          backgroundColor: '#fff',
          borderWidth: isSelected ? 2 : 1,
          borderColor: isSelected ? C.green : C.line,
          borderRadius: 14,
          shadowColor: C.navy, shadowOffset: { width: 0, height: 1 },
          shadowOpacity: pressed ? 0.09 : 0.05, shadowRadius: 3,
          elevation: pressed ? 3 : 1,
          opacity: pressed ? 0.97 : 1,
        })}
      >
        {/* ── top row ── */}
        <View style={{ flexDirection: 'row', alignItems: 'center', padding: 14, paddingBottom: 0, gap: 10 }}>
          {selectMode && (
            <View style={{
              width: 22, height: 22, borderRadius: 6, borderWidth: 2,
              borderColor: isSelected ? C.green : '#c9d0dc',
              backgroundColor: isSelected ? C.green : '#fff',
              alignItems: 'center', justifyContent: 'center',
            }}>
              {isSelected && <Ionicons name="checkmark" size={12} color="#fff" />}
            </View>
          )}

          {/* avatar */}
          <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: C.greenSoft, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontSize: 13, fontWeight: '700', color: C.green }}>{ini}</Text>
          </View>

          {/* name + leave type */}
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={{ fontSize: 15, fontWeight: '700', color: C.text }} numberOfLines={1}>{name}</Text>
            <Text style={{ fontSize: 12, color: C.muted, marginTop: 1 }} numberOfLines={1}>
              <Text style={{ color: C.green }}>{leaveLabel}</Text>
              {item.employeeID ? ` · ID ${item.employeeID}` : ''}
            </Text>
          </View>

          {/* urgency / status badge */}
          {isPending && days !== null ? (
            <View style={{ paddingHorizontal: 9, paddingVertical: 4, borderRadius: 20, backgroundColor: isSoon ? C.redSoft : C.amberSoft }}>
              <Text style={{ fontSize: 11, fontWeight: '600', color: isSoon ? C.red : C.amber }}>
                {startsLabel(days)}
              </Text>
            </View>
          ) : !isPending ? (
            <View style={{ paddingHorizontal: 9, paddingVertical: 4, borderRadius: 20, backgroundColor: isApproved ? C.greenSoft : isRejected ? C.redSoft : C.bg }}>
              <Text style={{ fontSize: 11, fontWeight: '600', color: isApproved ? C.green : isRejected ? C.red : C.muted }}>
                {isApproved ? 'Approved' : isRejected ? 'Rejected' : item.workflowState}
              </Text>
            </View>
          ) : null}
        </View>

        {/* ── facts grid ── */}
        <View style={{ flexDirection: 'row', backgroundColor: C.bg, borderRadius: 10, margin: 14, marginTop: 12, marginBottom: 0, overflow: 'hidden' }}>
          {([
            { label: 'DATES',   value: fmtShortDate(item.fromDate) },
            { label: 'DAYS',    value: daysBetween(item.fromDate, item.toDate) },
            { label: 'APPLIED', value: timeAgo(item.appliedDate || item.createdOn) },
          ] as const).map((f, i) => (
            <View key={f.label} style={{ flex: 1, paddingVertical: 9, paddingHorizontal: 10, borderRightWidth: i < 2 ? 1 : 0, borderRightColor: C.line }}>
              <Text style={{ fontSize: 10, fontWeight: '600', letterSpacing: 0.6, color: C.muted, textTransform: 'uppercase', marginBottom: 3 }}>
                {f.label}
              </Text>
              <Text style={{ fontSize: 14, fontWeight: '700', color: C.text }} numberOfLines={1}>{f.value}</Text>
            </View>
          ))}
        </View>

        {/* ── reason + details ── */}
        <View style={{
          flexDirection: 'row', alignItems: 'center',
          paddingHorizontal: 14, paddingTop: 10,
          paddingBottom: isPending && !selectMode ? 0 : 14,
          gap: 6,
        }}>
          <Text style={{ fontSize: 17, color: '#b3bacb', lineHeight: 20, marginTop: -2 }}>"</Text>
          <Text style={{ flex: 1, fontSize: 12, color: C.muted, lineHeight: 16 }} numberOfLines={2}>
            {item.remarks || '[Reason given]'}
          </Text>
          <TouchableOpacity onPress={() => { setSelectedId(item._id); setPopupOpen(true) }} hitSlop={8}>
            <Text style={{ fontSize: 12, fontWeight: '600', color: C.text }}>Details ›</Text>
          </TouchableOpacity>
        </View>

        {/* ── action buttons ── */}
        {isPending && !selectMode && (canReject || canApprove) && (
          <View style={{ flexDirection: 'row', gap: 10, padding: 14, paddingTop: 12 }}>
            {canReject && (
              <TouchableOpacity
                onPress={() => openRejectSheet([item])}
                activeOpacity={0.75}
                style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderWidth: 1.5, borderColor: C.redLine, borderRadius: 10, paddingVertical: 12, backgroundColor: '#fff' }}
              >
                <Ionicons name="close" size={15} color={C.red} />
                <Text style={{ fontSize: 14, fontWeight: '600', color: C.red }}>Reject</Text>
              </TouchableOpacity>
            )}
            {canApprove && (
              <TouchableOpacity
                onPress={() => { setSelectedId(item._id); setPopupOpen(true) }}
                activeOpacity={0.75}
                style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: C.green, borderRadius: 10, paddingVertical: 12 }}
              >
                <Ionicons name="checkmark" size={15} color="#fff" />
                <Text style={{ fontSize: 14, fontWeight: '700', color: '#fff' }}>Approve</Text>
              </TouchableOpacity>
            )}
          </View>
        )}
      </Pressable>
    )
  }, [activeTab, selectMode, selected, toggleSelect, openRejectSheet, isPending, canApprove, canReject])

  // ── empty ─────────────────────────────────────────────────────────────────
  const ListEmpty = useCallback(() => {
    if (loading) return <View style={{ paddingTop: 60, alignItems: 'center' }}><ActivityIndicator size="large" color={C.navy} /></View>
    return (
      <View style={{ paddingTop: 60, alignItems: 'center', paddingHorizontal: 24 }}>
        <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center', marginBottom: 12 }}>
          <Ionicons name="checkmark-done-outline" size={28} color={C.muted} />
        </View>
        <Text style={{ fontSize: 14, fontWeight: '600', color: C.text, marginBottom: 4 }}>All caught up</Text>
        <Text style={{ fontSize: 13, color: C.muted, textAlign: 'center' }}>
          {activeTab === 'pending' ? 'No special leave requests waiting' : `No ${activeTab} requests found`}
        </Text>
      </View>
    )
  }, [loading, activeTab])

  // ─── render ───────────────────────────────────────────────────────────────
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>

      {/* ── pending count + select toggle ── */}
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 14, paddingBottom: 4 }}>
        <Text style={{ flex: 1, fontSize: 13, color: C.muted }}>
          {(tabCounts.pending || 0) > 0 ? `${tabCounts.pending} waiting for you` : 'All caught up'}
        </Text>
        {activeTab === 'pending' && (tabCounts.pending || 0) > 0 && (
          <Pressable
            onPress={() => { if (selectMode) exitSelectMode(); else setSelectMode(true) }}
            style={{ paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, borderWidth: 1, borderColor: selectMode ? C.navy : '#c9d0dc', backgroundColor: selectMode ? C.navy : 'transparent' }}
          >
            <Text style={{ fontSize: 12, fontWeight: '600', color: selectMode ? '#fff' : C.navy }}>
              {selectMode ? 'Cancel' : 'Select'}
            </Text>
          </Pressable>
        )}
      </View>

      {/* ── search ── */}
      <View style={{ paddingHorizontal: 16, paddingBottom: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#fff', borderWidth: 1, borderColor: C.line, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12 }}>
          <Ionicons name="search-outline" size={16} color={C.muted} />
          <TextInput
            style={{ flex: 1, fontSize: 14, color: C.text, paddingVertical: 0 }}
            placeholder="Search name, ID or date"
            placeholderTextColor="#a3abbb"
            value={search}
            onChangeText={setSearch}
            returnKeyType="search"
            autoCorrect={false}
          />
          {search.length > 0 && (
            <Pressable onPress={() => setSearch('')} hitSlop={8}>
              <Ionicons name="close-circle" size={16} color="#c9d0dc" />
            </Pressable>
          )}
        </View>
      </View>

      {/* ── filter tabs ── */}
      <View style={{ marginHorizontal: 16, marginBottom: 14, flexDirection: 'row', backgroundColor: C.bgDark, borderRadius: 12, padding: 4, gap: 2 }}>
        {TABS.map(tab => {
          const isActive = activeTab === tab.key
          const count    = tabCounts[tab.key] ?? 0
          return (
            <Pressable
              key={tab.key}
              onPress={() => { setActiveTab(tab.key); exitSelectMode() }}
              style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 9, paddingHorizontal: 4, borderRadius: 9, gap: 5, backgroundColor: isActive ? '#fff' : 'transparent', shadowColor: isActive ? C.navy : 'transparent', shadowOffset: { width: 0, height: 1 }, shadowOpacity: isActive ? 0.08 : 0, shadowRadius: 2, elevation: isActive ? 1 : 0 }}
            >
              <Text style={{ fontSize: 13, fontWeight: isActive ? '700' : '500', color: isActive ? C.text : C.muted }}>{tab.label}</Text>
              {count > 0 && <Text style={{ fontSize: 11, fontWeight: '500', color: isActive ? C.green : '#a3abbb' }}>{count}</Text>}
            </Pressable>
          )
        })}
      </View>

      {/* ── list ── */}
      <FlatList
        data={records}
        keyExtractor={i => i._id}
        renderItem={renderCard}
        ListEmptyComponent={ListEmpty}
        contentContainerStyle={{ paddingBottom: selectMode ? 90 : 24, paddingTop: 2 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); reload() }} tintColor={C.navy} />}
        onEndReached={() => { if (records.length < totalCount) setPage(p => p + 1) }}
        onEndReachedThreshold={0.3}
        showsVerticalScrollIndicator={false}
      />

      {/* ── bulk bar ── */}
      {selectMode && (
        <SafeAreaView edges={['bottom']} style={{ position: 'absolute', bottom: 0, left: 0, right: 0 }}>
          <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 8, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: C.line, shadowColor: '#000', shadowOffset: { width: 0, height: -2 }, shadowOpacity: 0.07, shadowRadius: 6, elevation: 8 }}>
            <TouchableOpacity
              disabled={selected.size === 0}
              onPress={() => openRejectSheet(records.filter(r => selected.has(r._id)))}
              style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderWidth: 1.5, borderColor: C.redLine, borderRadius: 10, paddingVertical: 13, opacity: selected.size === 0 ? 0.4 : 1 }}
            >
              <Text style={{ fontSize: 14, fontWeight: '600', color: C.red }}>
                {selected.size > 0 ? `Reject ${selected.size}` : 'Reject'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              disabled={selected.size === 0}
              onPress={() => { exitSelectMode(); showToast(`${selected.size} request(s) approved`); reload() }}
              style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: C.green, borderRadius: 10, paddingVertical: 13, opacity: selected.size === 0 ? 0.4 : 1 }}
            >
              <Text style={{ fontSize: 14, fontWeight: '700', color: '#fff' }}>
                {selected.size > 0 ? `Approve ${selected.size}` : 'Approve'}
              </Text>
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      )}

      {/* ── reject sheet ── */}
      <Modal visible={rejectTargets.length > 0} transparent animationType="none" onRequestClose={closeRejectSheet}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
          <Pressable style={{ flex: 1, backgroundColor: 'rgba(20,33,58,0.5)' }} onPress={closeRejectSheet}>
            <Animated.View style={{ position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, transform: [{ translateY: sheetAnim }] }}>
              <Pressable onPress={e => e.stopPropagation()}>
                <View style={{ padding: 20, paddingBottom: Platform.OS === 'ios' ? 32 : 20 }}>
                  <View style={{ width: 36, height: 4, borderRadius: 2, backgroundColor: C.line, alignSelf: 'center', marginBottom: 16 }} />
                  <Text style={{ fontSize: 17, fontWeight: '700', color: C.text, marginBottom: 4 }}>
                    {rejectTargets.length === 1
                      ? `Reject ${rejectTargets[0]?.employeeName ?? ''}'s leave?`
                      : `Reject ${rejectTargets.length} requests?`}
                  </Text>
                  <Text style={{ fontSize: 13, color: C.muted, marginBottom: 14 }}>
                    {rejectTargets.length === 1
                      ? `${rejectTargets[0]?.leaveTitle || 'Special Leave'} · ${fmtShortDate(rejectTargets[0]?.fromDate)}`
                      : 'The same reason will be sent to each employee.'}
                  </Text>
                  <TextInput
                    value={rejectReason}
                    onChangeText={v => { setRejectReason(v); if (v.trim()) setRejectError('') }}
                    placeholder="Reason for rejecting (shared with the employee)"
                    placeholderTextColor="#a3abbb"
                    multiline numberOfLines={4} textAlignVertical="top"
                    style={{ borderWidth: 1, borderColor: rejectError ? C.red : C.line, borderRadius: 10, padding: 12, fontSize: 13, color: C.text, minHeight: 84, backgroundColor: rejectError ? '#fff' : C.bg }}
                  />
                  {!!rejectError && <Text style={{ fontSize: 12, color: C.red, marginTop: 6 }}>{rejectError}</Text>}
                  <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
                    <TouchableOpacity onPress={closeRejectSheet} style={{ flex: 1, alignItems: 'center', paddingVertical: 13, borderRadius: 10, backgroundColor: C.bg }}>
                      <Text style={{ fontSize: 14, fontWeight: '600', color: C.text }}>Cancel</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={handleConfirmReject} style={{ flex: 1, alignItems: 'center', paddingVertical: 13, borderRadius: 10, backgroundColor: C.red }}>
                      <Text style={{ fontSize: 14, fontWeight: '700', color: '#fff' }}>Reject</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </Pressable>
            </Animated.View>
          </Pressable>
        </KeyboardAvoidingView>
      </Modal>

      {/* ── toast ── */}
      {toastVisible && (
        <Animated.View style={{ position: 'absolute', bottom: 96, alignSelf: 'center', backgroundColor: C.navy, borderRadius: 10, paddingHorizontal: 16, paddingVertical: 10, opacity: toastAnim, transform: [{ translateY: toastAnim.interpolate({ inputRange: [0, 1], outputRange: [30, 0] }) }], zIndex: 40 }}>
          <Text style={{ fontSize: 13, color: '#fff' }}>{toastMsg}</Text>
        </Animated.View>
      )}

      {/* ── detail popup ── */}
      <SpecialLeaveRequestsPopup
        isOpen={popupOpen}
        onClose={() => { setPopupOpen(false); setSelectedId(null) }}
        selectedRequestId={selectedId}
        initialSelectedRequest={null}
        userMode="approver"
        sourceCollectionName={collectionName}
        onActionSuccess={() => { reload(); showToast('Action completed') }}
      />
    </View>
  )
}
