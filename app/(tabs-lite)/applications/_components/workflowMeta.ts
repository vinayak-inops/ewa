import type { Ionicons } from '@expo/vector-icons'
import type { ComponentProps } from 'react'

// workflowName (as returned by the API) -> request type
export type WorkflowKey =
  | 'leave' | 'specialLeave' | 'editPunch' | 'shiftChange' | 'outDuty' | 'ot'
  | 'wfh' | 'forgotPunch' | 'leaveEncashment' | 'compOff'

export const WORKFLOW_META: Record<WorkflowKey, { title: string; icon: ComponentProps<typeof Ionicons>['name']; collection: string }> = {
  leave:           { title: 'Leave',          icon: 'calendar-outline',        collection: 'leaveApplication' },
  specialLeave:    { title: 'Special Leave',  icon: 'calendar-outline',        collection: 'specialLeaveApplication' },
  editPunch:       { title: 'Edit Punch',     icon: 'create-outline',          collection: 'editPunchApplication' },
  shiftChange:     { title: 'Shift Change',   icon: 'time-outline',            collection: 'shiftChangeApplication' },
  outDuty:         { title: 'Out Duty',       icon: 'navigate-outline',        collection: 'outDutyApplication' },
  ot:              { title: 'OT Apply',       icon: 'briefcase-outline',       collection: 'otApplication' },
  wfh:             { title: 'Work From Home', icon: 'home-outline',            collection: 'wfhApplication' },
  forgotPunch:     { title: 'Punch Apply',    icon: 'finger-print-outline',    collection: 'forgotPunchApplication' },
  leaveEncashment: { title: 'Encashment',     icon: 'cash-outline',            collection: 'leaveEncashmentApplication' },
  compOff:         { title: 'Comp Off',       icon: 'swap-horizontal-outline', collection: 'leaveApplication' },
}

export function workflowKey(name: unknown): WorkflowKey | null {
  const n = String(name ?? '').toLowerCase().replace(/\s+/g, '').replace(/application$/, '')
  const map: Record<string, WorkflowKey> = {
    leave: 'leave', specialleave: 'specialLeave', editpunch: 'editPunch', shiftchange: 'shiftChange',
    outduty: 'outDuty', ot: 'ot', wfh: 'wfh', forgotpunch: 'forgotPunch',
    leaveencashment: 'leaveEncashment', compoff: 'compOff',
  }
  return map[n] ?? null
}

