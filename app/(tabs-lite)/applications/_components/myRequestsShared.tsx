import { useGetRequest } from '@/hooks/api/useGetRequest'
import { RootState } from '@/store'
import { Ionicons } from '@expo/vector-icons'
import React, { ComponentProps, forwardRef, useCallback, useImperativeHandle, useMemo, useRef, useState } from 'react'
import { ActivityIndicator, FlatList, Pressable, Text, View } from 'react-native'
import { useSelector } from 'react-redux'
import ServiceIcon from './ServiceIcon'
import { WORKFLOW_META, workflowKey } from './workflowMeta'
import type { WorkflowKey } from './workflowMeta'
import CompoffRequestsPopupApplier, { mapBackendToCompoffRequest } from '../compoff-application/applier/compoff-requests-popup-applier'
import EditPunchRequestsPopupApplier, { mapBackendToEditPunchRecord } from '../edit-punch/applier/edit-punch-requests-popup-applier'
import EncashmentRequestsPopupApplier, { mapBackendToEncashmentRequest } from '../encashment-application/applier/encashment-requests-popup-applier'
import LeaveRequestsPopupApplier, { mapBackendToLeaveRequest } from '../leave-application/leave-application/applier/leave-requests-popup-applier'
import SpecialLeaveRequestsPopupApplier, { mapBackendToSpecialLeaveRequest } from '../leave-application/special-leave-application/applier/special-leave-requests-popup-applier'
import OtRequestsPopupApplier, { mapBackendToOtRequest } from '../ot-application/applier/ot-requests-popup-applier'
import OutDutyRequestsPopupApplier, { mapBackendToOutDutyRequest } from '../out-duty-application/applier/out-duty-requests-popup-applier'
import PunchRequestsPopupApplier, { mapBackendToPunchRequest } from '../punch-application/applier/punch-requests-popup-applier'
import ShiftRequestsPopupApplier, { mapBackendToShiftRequest } from '../shift-change/applier/shift-requests-popup-applier'
import WfhRequestsPopupApplier, { mapBackendToWfhRequest } from '../wfh-application/applier/wfh-requests-popup-applier'

// ── Collections ──────────────────────────────────────────────────────────────

export const COLLECTIONS = [
  'editPunchApplication',
  'shiftChangeApplication',
  'outDutyApplication',
  'otApplication',
  'wfhApplication',
  'forgotPunchApplication',
  'leaveEncashmentApplication',
  'leaveApplication',
]

const COLLECTION_META: Record<string, { title: string; icon: ComponentProps<typeof Ionicons>['name'] }> = {
  editPunchApplication:       { title: 'Edit Punch',     icon: 'create-outline' },
  shiftChangeApplication:     { title: 'Shift Change',   icon: 'time-outline' },
  outDutyApplication:         { title: 'Out Duty',       icon: 'navigate-outline' },
  otApplication:              { title: 'OT Apply',       icon: 'briefcase-outline' },
  wfhApplication:             { title: 'Work From Home', icon: 'home-outline' },
  forgotPunchApplication:     { title: 'Punch Apply',    icon: 'finger-print-outline' },
  leaveEncashmentApplication: { title: 'Encashment',     icon: 'cash-outline' },
  leaveApplication:           { title: 'Leave',          icon: 'calendar-outline' },
}


// ── Types ─────────────────────────────────────────────────────────────────────

export type ReqItem = {
  _id: string
  title: string
  icon: ComponentProps<typeof Ionicons>['name']
  detail: string
  applied: string
  workflowState: string
  workflowKey: WorkflowKey | null
  raw: any
}


// ── Helpers ───────────────────────────────────────────────────────────────────

function formatReqDate(iso: string): string {
  if (!iso) return '—'
  try {
    const d = new Date(iso)
    if (isNaN(d.getTime())) return /NaN/.test(String(iso)) ? '—' : String(iso)
    return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
  } catch { return iso }
}

export function mapReqItem(item: any): ReqItem {
  const col  = item.collectionName || item.sourceCollection || ''
  const wk   = workflowKey(item.workflowName)
  const meta = wk ? WORKFLOW_META[wk] : (COLLECTION_META[col] ?? { title: col || 'Application', icon: 'document-outline' as const })
  const ws   = (item.workflowState || item.status || '').toUpperCase() || 'PENDING'

  let detail = ''
  if (item.fromDate) {
    detail = item.fromDate
    if (item.toDate && item.toDate !== item.fromDate) detail += ` → ${item.toDate}`
  } else if (item.attendanceDate) {
    detail = item.attendanceDate
    if (item.punchedTime) detail += ` · ${item.punchedTime}`
  } else if (item.date) {
    detail = item.date
    if (item.calculatedOT) detail += ` · ${item.calculatedOT} hrs`
  }

  return {
    _id:          item._id || item.applicationId || '',
    title:        meta.title,
    icon:         meta.icon,
    detail:       detail || '—',
    applied:      `Applied ${formatReqDate(item.createdOn)}`,
    workflowState: ws,
    workflowKey: wk,
    raw: item,
  }
}

function statusStyle(ws: string) {
  const s = (ws || '').toUpperCase()
  if (s === 'APPROVED') return { bgClass: 'bg-[#e8f3ec]', textClass: 'text-[#1f6b3f]', label: 'Approved' }
  if (s === 'REJECTED') return { bgClass: 'bg-[#fdecec]', textClass: 'text-[#d64545]', label: 'Rejected' }
  if (s === 'FAILED')   return { bgClass: 'bg-[#fdecec]', textClass: 'text-[#d64545]', label: 'Failed' }
  return { bgClass: 'bg-[#fdf3e1]', textClass: 'text-[#b7791f]', label: 'Pending' }
}

// ── Card row (memoised) ───────────────────────────────────────────────────────

export const ReqCard = React.memo(({ item, index, onPress }: { item: ReqItem; index: number; onPress: (item: ReqItem) => void }) => {
  const ss = statusStyle(item.workflowState)
  return (
    <Pressable
      onPress={() => onPress(item)}
      className={`flex-row items-center gap-3 px-3.5 py-3 active:bg-[#f8fafc] ${index > 0 ? 'border-t border-[#f1f5f9]' : ''}`}
    >
      <ServiceIcon name={item.title === 'Leave' || item.title === 'Special Leave' ? 'Leave Application' : item.title} size={40} />
      <View className="flex-1 min-w-0">
        <Text className="text-sm font-semibold text-slate-800">{item.title}</Text>
        <Text className="text-xs text-slate-400" numberOfLines={1}>{item.detail}</Text>
        <Text className="text-[10px] text-slate-300 mt-0.5">{item.applied}</Text>
      </View>
      <View className={`rounded-full px-2.5 py-1 ${ss.bgClass}`}>
        <Text className={`text-[11px] font-semibold ${ss.textClass}`}>● {ss.label}</Text>
      </View>
      <Ionicons name="chevron-forward" size={15} color="#94a3b8" />
    </Pressable>
  )
})

export function renderPopup(sel: ReqItem, onClose: () => void) {
  const raw = sel.raw
  const id = String(sel._id || raw?._id || '')
  const common = { isOpen: true, onClose, selectedRequestId: id, onActionSuccess: () => {} }
  const collection = sel.workflowKey ? WORKFLOW_META[sel.workflowKey].collection : ''
  switch (sel.workflowKey) {
    case 'leave':
      return <LeaveRequestsPopupApplier {...common} initialSelectedRequest={mapBackendToLeaveRequest(raw)} isSelfPermission sourceCollectionName={collection} />
    case 'specialLeave':
      return <SpecialLeaveRequestsPopupApplier {...common} initialSelectedRequest={mapBackendToSpecialLeaveRequest(raw)} isSelfPermission sourceCollectionName={collection} />
    case 'editPunch':
      return <EditPunchRequestsPopupApplier {...common} initialSelectedRequest={mapBackendToEditPunchRecord(raw)} sourceCollectionName={collection} />
    case 'shiftChange':
      return <ShiftRequestsPopupApplier {...common} initialSelectedRequest={mapBackendToShiftRequest(raw)} />
    case 'outDuty':
      return <OutDutyRequestsPopupApplier {...common} initialSelectedRequest={mapBackendToOutDutyRequest(raw)} sourceCollectionName={collection} />
    case 'ot':
      return <OtRequestsPopupApplier {...common} initialSelectedRequest={mapBackendToOtRequest(raw)} sourceCollectionName={collection} />
    case 'wfh':
      return <WfhRequestsPopupApplier {...common} initialSelectedRequest={mapBackendToWfhRequest(raw)} sourceCollectionName={collection} />
    case 'forgotPunch':
      return <PunchRequestsPopupApplier {...common} initialSelectedRequest={mapBackendToPunchRequest(raw)} sourceCollectionName={collection} />
    case 'leaveEncashment':
      return <EncashmentRequestsPopupApplier {...common} initialSelectedRequest={mapBackendToEncashmentRequest(raw)} isSelfPermission sourceCollectionName={collection} />
    case 'compOff':
      return <CompoffRequestsPopupApplier {...common} initialSelectedRequest={mapBackendToCompoffRequest(raw)} sourceCollectionName={collection} />
    default:
      return null
  }
}

