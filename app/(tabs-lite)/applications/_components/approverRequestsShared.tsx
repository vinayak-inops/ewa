import { useGetRequest } from '@/hooks/api/useGetRequest'
import { usePostRequest } from '@/hooks/api/usePostRequest'
import { useRolePermissions } from '@/hooks/api/useRolePermissions'
import { useScreenPermissions } from '@/hooks/auth/useScreenPermissions'
import { RootState } from '@/store'
import { Ionicons } from '@expo/vector-icons'
import { useRouter } from 'expo-router'
import React, {
  ComponentProps,
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react'
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useSelector } from 'react-redux'
import CompoffRequestsPopupApprover from '../compoff-application/approver/compoff-requests-popup-approver'
import EditPunchRequestsPopupApprover from '../edit-punch/approver/edit-punch-requests-popup-approver'
import EncashmentRequestsPopupApprover from '../encashment-application/approver/encashment-requests-popup-approver'
import LeaveRequestsPopupApprover from '../leave-application/leave-application/approver/leave-requests-popup-approver'
import SpecialLeaveRequestsPopupApprover from '../leave-application/special-leave-application/approver/special-leave-requests-popup-approver'
import OtRequestsPopupApprover from '../ot-application/approver/ot-requests-popup-approver'
import OutDutyRequestsPopupApprover from '../out-duty-application/approver/out-duty-requests-popup-approver'
import PunchRequestsPopupApprover from '../punch-application/approver/punch-requests-popup-approver'
import ShiftRequestsPopupApprover from '../shift-change/approver/shift-requests-popup-approver'
import WfhRequestsPopupApprover from '../wfh-application/approver/wfh-requests-popup-approver'
import { mapBackendToCompoffRequest } from '../compoff-application/applier/compoff-requests-popup-applier'
import { mapBackendToEncashmentRequest } from '../encashment-application/applier/encashment-requests-popup-applier'
import { mapBackendToLeaveRequest } from '../leave-application/leave-application/applier/leave-requests-popup-applier'
import { mapBackendToSpecialLeaveRequest } from '../leave-application/special-leave-application/applier/special-leave-requests-popup-applier'
import { mapBackendToOtRequest } from '../ot-application/applier/ot-requests-popup-applier'
import { mapBackendToOutDutyRequest } from '../out-duty-application/applier/out-duty-requests-popup-applier'
import { mapBackendToPunchRequest } from '../punch-application/applier/punch-requests-popup-applier'
import { mapBackendToShiftRequest } from '../shift-change/applier/shift-requests-popup-applier'
import { mapBackendToWfhRequest } from '../wfh-application/applier/wfh-requests-popup-applier'
import { WORKFLOW_META, workflowKey } from './workflowMeta'
import type { WorkflowKey } from './workflowMeta'

// ── Collections ───────────────────────────────────────────────────────────────

export const COLLECTIONS = [
  'editPunchApplication',
  'shiftChangeApplication',
  'outDutyApplication',
  'otApplication',
  'wfhApplication',
  'forgotPunchApplication',
  'leaveEncashmentApplication',
  'leaveApplication',
  'compOffApplication',
]

const COLLECTION_META: Record<string, {
  title: string
  icon: ComponentProps<typeof Ionicons>['name']
  route: string
}> = {
  editPunchApplication:       { title: 'Edit Punch',     icon: 'create-outline',         route: '/(tabs-lite)/applications/edit-punch/approver' },
  shiftChangeApplication:     { title: 'Shift Change',   icon: 'time-outline',           route: '/(tabs-lite)/applications/shift-change/approver' },
  outDutyApplication:         { title: 'Out Duty',       icon: 'navigate-outline',       route: '/(tabs-lite)/applications/out-duty-application/approver' },
  otApplication:              { title: 'OT Apply',       icon: 'briefcase-outline',      route: '/(tabs-lite)/applications/ot-application/approver' },
  wfhApplication:             { title: 'Work From Home', icon: 'home-outline',           route: '/(tabs-lite)/applications/wfh-application/approver' },
  forgotPunchApplication:     { title: 'Punch Apply',    icon: 'finger-print-outline',   route: '/(tabs-lite)/applications/punch-application/approver' },
  leaveEncashmentApplication: { title: 'Encashment',     icon: 'cash-outline',           route: '/(tabs-lite)/applications/encashment-application/approver' },
  leaveApplication:           { title: 'Leave',          icon: 'calendar-outline',       route: '/(tabs-lite)/applications/leave-application/leave-application/approver' },
  compOffApplication:         { title: 'Comp Off',       icon: 'swap-horizontal-outline',route: '/(tabs-lite)/applications/compoff-application/approver' },
}


// ── Types ─────────────────────────────────────────────────────────────────────

export type ApproverItem = {
  _id: string
  collectionName: string
  rawItem: any
  employeeName: string
  employeeID: string
  initials: string
  timeAgo: string
  title: string
  icon: ComponentProps<typeof Ionicons>['name']
  route: string
  workflowKey: WorkflowKey | null
  detail: string
  urgencyLabel: string
  urgencyColor: 'red' | 'amber' | 'green' | null
}


// ── Helpers ───────────────────────────────────────────────────────────────────

function timeAgo(iso: string): string {
  if (!iso) return ''
  try {
    const diff = Date.now() - new Date(iso).getTime()
    const mins = Math.floor(diff / 60000)
    if (mins < 60) return mins <= 1 ? 'just now' : `${mins}m ago`
    const hrs = Math.floor(mins / 60)
    if (hrs < 24) return `${hrs}h ago`
    const days = Math.floor(hrs / 24)
    return days === 1 ? 'Yesterday' : `${days} days ago`
  } catch { return '' }
}

function urgencyFromDate(isoDate: string | undefined): { label: string; color: 'red' | 'amber' | 'green' | null } {
  if (!isoDate) return { label: '', color: null }
  try {
    const target = new Date(isoDate)
    if (isNaN(target.getTime())) return { label: '', color: null }
    const today = new Date(); today.setHours(0, 0, 0, 0)
    const diff = Math.round((target.getTime() - today.getTime()) / 86400000)
    if (diff < 0)  return { label: `${Math.abs(diff)} day${Math.abs(diff) !== 1 ? 's' : ''} old`, color: 'amber' }
    if (diff === 0) return { label: 'Today', color: 'red' }
    if (diff === 1) return { label: 'Tomorrow', color: 'red' }
    return { label: `Starts in ${diff} days`, color: 'amber' }
  } catch { return { label: '', color: null } }
}

function fmtDate(iso: string): string {
  if (!iso) return '—'
  try {
    const d = new Date(iso)
    if (isNaN(d.getTime())) return iso
    return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
  } catch { return iso }
}

export function mapApproverItem(item: any): ApproverItem {
  const col0 = item.collectionName || item.sourceCollection || ''
  const wk0  = workflowKey(item.workflowName) ?? workflowKey(col0)
  const col  = col0 || (wk0 === 'compOff' ? 'compOffApplication' : wk0 ? WORKFLOW_META[wk0].collection : '')
  const wk   = workflowKey(item.workflowName) ?? workflowKey(col)
  const meta = wk
    ? { ...WORKFLOW_META[wk], route: '' }
    : (COLLECTION_META[col] ?? { title: col || 'Application', icon: 'document-outline' as const })

  const name  = item.employeeName || item.name || 'Employee'
  const empId = item.employeeID || item.empId || item.employeeId || ''
  const inits = name.split(' ').map((w: string) => w[0] ?? '').join('').slice(0, 2).toUpperCase()

  let detail = ''
  let urgencyDate = ''
  if (item.fromDate) {
    detail = fmtDate(item.fromDate)
    if (item.toDate && item.toDate !== item.fromDate) detail += ` → ${fmtDate(item.toDate)}`
    urgencyDate = item.fromDate
  } else if (item.attendanceDate) {
    detail = fmtDate(item.attendanceDate)
    if (item.punchedTime) detail += ` · ${item.punchedTime}`
    urgencyDate = item.attendanceDate
  } else if (item.date) {
    detail = fmtDate(item.date)
    if (item.calculatedOT) detail += ` · ${item.calculatedOT} hrs`
    urgencyDate = item.date
  }

  const { label: urgencyLabel, color: urgencyColor } = urgencyFromDate(urgencyDate)

  return {
    _id:          item._id || item.applicationId || '',
    collectionName: col,
    rawItem:      item,
    employeeName: name,
    employeeID:   empId,
    initials:     inits,
    timeAgo:      timeAgo(item.createdOn),
    title:        meta.title,
    icon:         meta.icon,
    route:        (meta as any).route ?? '',
    workflowKey:  wk,
    detail:       detail || '—',
    urgencyLabel,
    urgencyColor,
  }
}

// Collection each workflow's popup posts to (compOff lives in leaveApplication).
export type ActionKey = 'approve' | 'reject' | 'cancel'

export function postCollectionFor(item: ApproverItem): string {
  return item.workflowKey ? WORKFLOW_META[item.workflowKey].collection : item.collectionName
}

// Builds the same request the matching approver popup sends, chosen by workflowName.
function buildActionPayload(item: ApproverItem, action: ActionKey, comment: string, approverId: string) {
  const raw: any = item.rawItem ?? {}
  const pad = (n: number) => n < 10 ? `0${n}` : `${n}`
  const ist = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }))
  const base = `${ist.getFullYear()}-${pad(ist.getMonth()+1)}-${pad(ist.getDate())}T${pad(ist.getHours())}:${pad(ist.getMinutes())}:${pad(ist.getSeconds())}`
  const ms = String(ist.getMilliseconds()).padStart(3, '0')
  const createdOn = `${base}.${ms}+05:30`
  const uploadTime = base
  const collectionName = postCollectionFor(item)
  const wk = item.workflowKey
  const rowApprover = raw.approverID || raw.approvedBy || raw.rejectedBy || raw.cancelledBy || ''
  const stateEvent = action === 'reject' ? 'REJECT' : action === 'cancel' ? 'CANCEL' : 'NEXT'
  const withBy = (data: any, id: string) => {
    if (id) { if (action === 'approve') data.approvedBy = id; else if (action === 'cancel') data.cancelledBy = id; else data.rejectedBy = id }
    return data
  }
  const wrap = (data: any, extra: any = {}) => ({
    tenant: raw.tenantCode || '', action: 'insert', id: item._id, event: 'application', collectionName, data, ...extra,
  })
  const common = (workflowName: string) => ({
    _id: item._id,
    tenantCode: raw.tenantCode || '',
    workflowName: raw.workflowName || workflowName,
    stateEvent,
    organizationCode: raw.organizationCode || '',
    isDeleted: raw.isDeleted ?? false,
    employeeID: raw.employeeID || item.employeeID,
    appliedDate: raw.appliedDate,
    createdOn: raw.createdOn || createdOn,
    workflowState: raw.workflowState,
    action,
    comment,
  })

  switch (wk) {
    case 'wfh':
      return wrap(withBy({
        ...common('wfh Application'),
        fromDate: raw.fromDate, toDate: raw.toDate, fromDuration: raw.fromDuration, toDuration: raw.toDuration,
        description: raw.description, uploadedBy: raw.uploadedBy || 'user', approverID: rowApprover,
      }, rowApprover))

    case 'shiftChange': {
      const src = raw.shiftList || raw.shift
      const shift = src ? {
        shiftCode: src.shiftCode, shiftName: src.shiftName, shiftStart: src.shiftStart, shiftEnd: src.shiftEnd,
        firstHalfStart: src.firstHalfStart, firstHalfEnd: src.firstHalfEnd,
        secondHalfStart: src.secondHalfStart, secondHalfEnd: src.secondHalfEnd,
        lunchStart: src.lunchStart, lunchEnd: src.lunchEnd, duration: src.duration,
        crossDay: src.crossDay, flexible: src.flexible,
        flexiFullDayDuration: src.flexiFullDayDuration, flexiHalfDayDuration: src.flexiHalfDayDuration,
        minimumDurationForFullDay: src.minimumDurationForFullDay, minimumDurationForHalfDay: src.minimumDurationForHalfDay,
      } : undefined
      const remarks = raw.Remarks || ''
      return wrap(withBy({
        ...common('shiftChange Application'),
        fromDate: raw.fromDate, toDate: raw.toDate, appliedDate: raw.appliedDate || '',
        shiftGroupCode: raw.shiftGroupCode || '',
        isAutomatic: typeof raw.isAutomatic === 'boolean' ? raw.isAutomatic : undefined,
        shift, uploadedBy: raw.createdBy || raw.uploadedBy || 'user',
        remarks, Remarks: remarks, approverID: rowApprover,
      }, rowApprover))
    }

    case 'forgotPunch':
      return wrap(withBy({
        ...common('forgotPunch Application'),
        attendanceDate: raw.attendanceDate, punchedTime: raw.punchedTime,
        transactionTime: raw.transactionTime || '', uploadTime: raw.uploadTime,
        inOut: raw.inOut, typeOfMovement: raw.typeOfMovement,
        uploadedBy: raw.uploadedBy || 'user', remarks: raw.remarks || '', approverID: rowApprover,
      }, rowApprover))

    case 'outDuty':
      return wrap(withBy({
        ...common('outDuty Application'),
        fromDate: raw.fromDate, toDate: raw.toDate, fromDuration: raw.fromDuration, toDuration: raw.toDuration,
        Reason: raw.Reason, OutDutyAddress: raw.OutDutyAddress, remarks: raw.remarks || '',
        uploadedBy: raw.uploadedBy || 'user', approverID: rowApprover,
      }, rowApprover))

    case 'ot': {
      const id = raw.approverID || ''
      return {
        tenant: raw.tenantCode || '', action, id: item._id, event: 'application', collectionName,
        data: {
          _id: item._id,
          tenantCode: raw.tenantCode || '',
          workflowName: raw.workflowName || 'ot Application',
          stateEvent,
          organizationCode: raw.organizationCode || '',
          isDeleted: raw.isDeleted ?? false,
          employeeID: raw.employeeID || item.employeeID,
          date: raw.date, calculatedOT: raw.calculatedOT, approvedOT: raw.approvedOT,
          remarks: raw.remarks || '',
          uploadedBy: raw.uploadedBy || 'user', createdBy: raw.createdBy || 'user',
          createdOn: raw.createdOn || createdOn, uploadTime: raw.uploadTime,
          appliedDate: raw.appliedDate, workflowState: raw.workflowState,
          comment, approverID: id,
          ...(action === 'cancel' && id ? { cancelledBy: id } : {}),
        },
      }
    }

    case 'leave':
      return wrap(withBy({
        ...common('leave Application'),
        leaveCode: raw.leaveCode || '',
        fromDate: raw.fromDate, toDate: raw.toDate,
        leaves: Array.isArray(raw.leaves) ? raw.leaves : [],
        uploadTime: raw.uploadTime || uploadTime, uploadedBy: raw.uploadedBy || 'user',
        remarks: raw.remarks || '', approverID: rowApprover,
      }, rowApprover))

    case 'specialLeave':
      return wrap(withBy({
        ...common('specialLeave Application'),
        leaveCode: raw.leaveCode || '', leaveTitle: raw.leaveTitle || '', typeOfAbsence: raw.typeOfAbsence || '',
        fromDate: raw.fromDate, toDate: raw.toDate,
        lastDayOfWork: raw.lastDayOfWork || '', noOfDays: raw.noOfDays,
        DOBOfChild: raw.DOBOfChild || '', AdoptionPlacementDate: raw.AdoptionPlacementDate || '',
        leaves: Array.isArray(raw.leaves) ? raw.leaves : [],
        uploadTime: raw.uploadTime || uploadTime, uploadedBy: raw.uploadedBy || 'user',
        remarks: raw.remarks || '', approverID: rowApprover,
      }, rowApprover))

    case 'editPunch': {
      const data: any = {
        employeeID: raw.employeeID || '', employeeName: raw.employeeName || '',
        punchedTime: raw.punchedTime || '', transactionTime: raw.transactionTime || '',
        inOut: raw.inOut || '', typeOfMovement: raw.typeOfMovement || '',
        newAttendanceDate: raw.newAttendanceDate || '', attendanceDate: raw.attendanceDate || '',
        appliedDate: raw.appliedDate || '', remarks: raw.remarks || '',
        workflowState: raw.workflowState || '',
        workflowName: raw.workflowName || 'EditPunch Application',
        stateEvent, tenantCode: raw.tenantCode || '', organizationCode: raw.organizationCode || '',
        approverID: raw.approverID || '',
        _id: item._id, isDeleted: raw.isDeleted || false, createdOn: raw.createdOn || createdOn,
      }
      if (action === 'approve') data.approvedBy = approverId; else if (action === 'cancel') data.cancelledBy = approverId; else data.rejectedBy = approverId
      if (comment) data.comment = comment
      return wrap(data)
    }

    case 'leaveEncashment':
      return {
        tenant: '', action: 'update', id: item._id, event: 'application', collectionName,
        data: {
          employeeID: raw.employeeID, leaveCode: raw.leaveCode, balance: raw.balance,
          appliedDate: raw.appliedDate,
          remarks: action === 'approve' ? (raw.remarks || '') : comment,
          ...(comment ? { comment } : {}),
          workflowName: 'leaveEncashment Application', tenantCode: '',
          uploadedBy: raw.uploadedBy, createdBy: raw.uploadedBy,
          createdOn: raw.createdOn || createdOn, uploadTime,
          organizationCode: '', stateEvent: action === 'approve' ? 'APPROVE' : action === 'cancel' ? 'CANCEL' : 'REJECT',
          workflowState: raw.workflowState,
        },
      }

    case 'compOff': {
      const extra = action === 'approve'
        ? { action: 'approve', stateEvent: 'APPROVED', workflowState: 'APPROVED', ...(comment ? { comment } : {}) }
        : action === 'cancel'
          ? { action: 'cancel', stateEvent: 'CANCELLED', workflowState: 'CANCELLED', comment }
          : { action: 'reject', stateEvent: 'REJECTED', workflowState: 'REJECTED', comment }
      return {
        tenant: raw.tenantCode || '', id: item._id, event: 'application', collectionName,
        data: {
          _id: item._id, tenantCode: raw.tenantCode || '',
          workflowName: raw.workflowName || 'compOff Application',
          organizationCode: raw.organizationCode || '', isDeleted: raw.isDeleted ?? false,
          employeeID: raw.employeeID || item.employeeID,
          fromDate: raw.fromDate, toDate: raw.toDate,
          fromDuration: raw.fromDuration, toDuration: raw.toDuration,
          availForDates: raw.availForDates || [],
          remarks: raw.remarks, uploadedBy: raw.uploadedBy || '',
          createdOn: raw.createdOn || createdOn, uploadTime: raw.uploadTime,
          appliedDate: raw.appliedDate, approverID: rowApprover,
          ...extra,
        },
      }
    }

    default: {
      // Unknown workflow: generic payload.
      const data: any = {
        ...raw, _id: item._id, stateEvent, action, comment, approverID: approverId,
        createdOn: raw.createdOn || createdOn,
      }
      if (action === 'approve') data.approvedBy = approverId
      if (action === 'reject')  data.rejectedBy = approverId
      if (action === 'cancel')  data.cancelledBy = approverId
      return wrap(data)
    }
  }
}

// ── Action Modal ──────────────────────────────────────────────────────────────

export type ActionTarget = { item: ApproverItem; action: ActionKey }

export function ActionModal({ target, approverId, tenantCode, employeeId, onClose, onSuccess }: {
  target: ActionTarget | null
  approverId: string
  tenantCode: string
  employeeId: string
  onClose: () => void
  onSuccess: (itemId: string) => void
}) {
  const insets = useSafeAreaInsets()
  const [comment, setComment] = useState('')
  const [error, setError]     = useState('')

  const act = target?.action ?? 'reject'

  useEffect(() => {
    if (target) { setComment(''); setError('') }
  }, [target])

  const { post, loading } = usePostRequest<any>({
    url: target ? postCollectionFor(target.item) : 'noop',
    headers: { 'X-Tenant': tenantCode, 'X-User-Id': employeeId },
    onSuccess: () => {
      if (target) onSuccess(target.item._id)
      onClose()
    },
    onError: () => setError('Action failed. Please try again.'),
  })

  function handleSubmit() {
    if (!target || loading) return
    if (act !== 'approve' && !comment.trim()) {
      setError(`Please enter a reason to ${act === 'cancel' ? 'cancel' : 'reject'}.`); return
    }
    setError('')
    post(buildActionPayload(target.item, act, comment.trim(), approverId))
  }

  if (!target) return null

  const who = `${target.item.employeeName}'s ${target.item.title.toLowerCase()} request (${target.item.detail})`

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' }} onPress={onClose}>
          <Pressable onPress={() => {}}>
            <View className="bg-white rounded-tl-[18px] rounded-tr-[18px] px-4 pt-[22px]" style={{ paddingBottom: insets.bottom + 18 }}>
              <Text className="text-[17px] font-bold text-[#1b2333]">
                {act === 'approve' ? 'Approve this request?' : act === 'cancel' ? 'Cancel this request?' : 'Reject this request?'}
              </Text>
              <Text className="text-[13px] text-[#7a8499] mt-1.5 mb-5 leading-5">
                {act === 'approve' ? `${who} will be approved.`
                  : act === 'cancel' ? `${who} will be withdrawn.`
                  : `${who} will be rejected and the employee notified.`}
              </Text>
              <TextInput
                value={comment}
                onChangeText={(t) => { setComment(t); if (t.trim()) setError('') }}
                placeholder={act === 'approve' ? 'Comment (optional)' : act === 'cancel' ? 'Reason for cancellation' : 'Reason for rejection (shared with the employee)'}
                placeholderTextColor="#7a8499"
                multiline
                className="bg-[#f3f5f9] rounded-xl px-[14px] py-3 text-[13px] text-[#1b2333] mb-2"
                style={{ minHeight: 60, textAlignVertical: 'top', borderWidth: error ? 1 : 0, borderColor: '#c53030' }}
              />
              {!!error && <Text className="text-xs text-[#c53030] mb-3">{error}</Text>}
              <View className="flex-row gap-[10px] mt-1">
                <Pressable onPress={onClose} className="flex-1 py-[14px] rounded-xl items-center bg-[#f3f5f9]">
                  <Text className="text-sm font-semibold text-[#1b2333]">
                    {act === 'cancel' ? 'Keep it' : act === 'approve' ? 'Not now' : 'Go back'}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={handleSubmit}
                  disabled={loading}
                  className={`flex-1 py-[14px] rounded-xl items-center ${act === 'approve' ? 'bg-[#1f6b3f]' : 'bg-[#c53030]'}`}
                  style={{ opacity: loading ? 0.5 : 1 }}
                >
                  {loading
                    ? <ActivityIndicator size="small" color="#fff" />
                    : <Text className="text-sm font-semibold text-white">
                        {act === 'approve' ? 'Yes, approve' : act === 'cancel' ? 'Yes, cancel' : 'Yes, reject'}
                      </Text>}
                </Pressable>
              </View>
            </View>
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  )
}

// ── Card (memoised) ───────────────────────────────────────────────────────────

const urgencyBg:   Record<string, string> = { red: 'bg-[#fdecec]', amber: 'bg-[#fdf3e1]', green: 'bg-[#e8f3ec]' }
const urgencyText: Record<string, string> = { red: 'text-[#d64545]', amber: 'text-[#b7791f]', green: 'text-[#1f6b3f]' }

export const ApproverCard = React.memo(({ item, onPress, onApprove, onReject, onCancel, canApprove, canReject, canCancel }: {
  item: ApproverItem
  onPress: () => void
  onApprove: () => void
  onReject: () => void
  onCancel: () => void
  canApprove: boolean
  canReject: boolean
  canCancel: boolean
}) => {
  const wfs = String(item.rawItem?.workflowState || '').toUpperCase()
  const isProcessed = ['APPROVED', 'REJECT', 'CANCEL', 'FAIL'].some(k => wfs.includes(k))
  const showActions = !isProcessed
  return (
  <Pressable onPress={onPress} className="bg-white rounded-2xl border border-slate-100 p-3.5 active:opacity-90">
    {/* Top row: avatar + name + type badge */}
    <View className="flex-row items-center gap-2.5">
      <View className="w-9 h-9 rounded-full bg-[#e8f3ec] items-center justify-center">
        <Text className="text-[13px] font-bold text-[#1f6b3f]">{item.initials}</Text>
      </View>
      <View className="flex-1 min-w-0">
        <Text className="text-sm font-bold text-slate-800">{item.employeeName}</Text>
        <Text className="text-[11px] text-slate-400">
          {item.employeeID ? `ID ${item.employeeID}` : ''}{item.employeeID && item.timeAgo ? ' · ' : ''}{item.timeAgo}
        </Text>
      </View>
      <View className="flex-row items-center gap-1 border border-[#cfe3d6] bg-[#e8f3ec] rounded-full px-2.5 py-1">
        <Ionicons name={item.icon} size={12} color="#1f6b3f" />
        <Text className="text-[11px] font-semibold text-[#1f6b3f]">{item.title}</Text>
      </View>
    </View>

    {/* Bottom row: detail + urgency badge + action buttons */}
    <View className="flex-row items-center gap-2.5 mt-3 pt-3 border-t border-[#f1f5f9]">
      <View className="flex-1">
        <Text className="text-[13px] text-slate-700">{item.detail}</Text>
        {item.urgencyLabel && item.urgencyColor ? (
          <View className={`self-start mt-1 px-1.5 py-0.5 rounded ${urgencyBg[item.urgencyColor]}`}>
            <Text className={`text-[11px] font-semibold ${urgencyText[item.urgencyColor]}`}>{item.urgencyLabel}</Text>
          </View>
        ) : null}
      </View>
      {showActions && (canCancel || canReject || canApprove) && (
        <View className="flex-row items-center rounded-full border border-slate-200 bg-white overflow-hidden">
          {canCancel && (
            <Pressable className="w-8 h-8 items-center justify-center active:bg-slate-100" onPress={onCancel} hitSlop={4}>
              <Ionicons name="ban-outline" size={15} color="#64748b" />
            </Pressable>
          )}
          {canCancel && (canReject || canApprove) && <View className="w-px h-4 bg-slate-200" />}
          {canReject && (
            <Pressable className="w-8 h-8 items-center justify-center active:bg-[#fdecec]" onPress={onReject} hitSlop={4}>
              <Ionicons name="close" size={16} color="#d64545" />
            </Pressable>
          )}
          {canReject && canApprove && <View className="w-px h-4 bg-slate-200" />}
          {canApprove && (
            <Pressable className="w-8 h-8 items-center justify-center active:bg-[#e8f3ec]" onPress={onApprove} hitSlop={4}>
              <Ionicons name="checkmark" size={16} color="#1f6b3f" />
            </Pressable>
          )}
        </View>
      )}
    </View>
  </Pressable>
  )
})

export function renderApproverPopup(it: ApproverItem, onClose: () => void, onDoneAction: (id: string) => void) {
  const raw = it.rawItem
  const id = String(it._id || raw?._id || '')
  const common = {
    isOpen: true,
    onClose,
    selectedRequestId: id,
    sourceCollectionName: it.collectionName,
    onActionSuccess: () => onDoneAction(id),
  }
  switch (it.workflowKey) {
    case 'leave':
      return <LeaveRequestsPopupApprover {...common} initialSelectedRequest={mapBackendToLeaveRequest(raw)} />
    case 'specialLeave':
      return <SpecialLeaveRequestsPopupApprover {...common} initialSelectedRequest={mapBackendToSpecialLeaveRequest(raw)} />
    case 'editPunch':
      return <EditPunchRequestsPopupApprover {...common} initialSelectedRequest={raw} />
    case 'shiftChange':
      return <ShiftRequestsPopupApprover {...common} initialSelectedRequest={mapBackendToShiftRequest(raw)} />
    case 'outDuty':
      return <OutDutyRequestsPopupApprover {...common} initialSelectedRequest={mapBackendToOutDutyRequest(raw)} />
    case 'ot':
      return <OtRequestsPopupApprover {...common} initialSelectedRequest={mapBackendToOtRequest(raw)} />
    case 'wfh':
      return <WfhRequestsPopupApprover {...common} initialSelectedRequest={mapBackendToWfhRequest(raw)} />
    case 'forgotPunch':
      return <PunchRequestsPopupApprover {...common} initialSelectedRequest={mapBackendToPunchRequest(raw)} />
    case 'leaveEncashment':
      return <EncashmentRequestsPopupApprover {...common} initialSelectedRequest={mapBackendToEncashmentRequest(raw)} />
    case 'compOff':
      return <CompoffRequestsPopupApprover {...common} initialSelectedRequest={mapBackendToCompoffRequest(raw)} />
    default:
      return null
  }
}


// Per-workflow approver permissions (approve / reject / cancel), once role data is loaded.
export function useApproverPermsFor() {
  const { loading: permsLoading } = useRolePermissions()
  const pWfh   = useScreenPermissions('applicationApprover', 'wfh')
  const pShift = useScreenPermissions('applicationApprover', 'shiftChange')
  const pPunch = useScreenPermissions('applicationApprover', 'punch')
  const pOut   = useScreenPermissions('applicationApprover', 'outDuty')
  const pOt    = useScreenPermissions('applicationApprover', 'overtime')
  const pLeave = useScreenPermissions('applicationApprover', 'leave')
  const pSpec  = useScreenPermissions('applicationApprover', 'specialLeave')
  const pEnc   = useScreenPermissions('applicationApprover', 'encashment')
  const pEdit  = useScreenPermissions('applicationApprover', 'editPunchApplication')
  const pComp  = useScreenPermissions('applicationApprover', 'compOff')
  return useCallback((k: WorkflowKey | null) => {
    if (permsLoading || !k) return undefined
    const m: Record<WorkflowKey, any> = {
      wfh: pWfh, shiftChange: pShift, forgotPunch: pPunch, outDuty: pOut, ot: pOt, leave: pLeave,
      specialLeave: pSpec, leaveEncashment: pEnc, editPunch: pEdit, compOff: pComp,
    }
    return m[k]
  }, [permsLoading, pWfh, pShift, pPunch, pOut, pOt, pLeave, pSpec, pEnc, pEdit, pComp])
}
