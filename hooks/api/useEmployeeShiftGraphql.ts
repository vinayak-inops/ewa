import { useGetRequest } from "@/hooks/api/useGetRequest"
import { useMemo } from "react"

// ── Types ─────────────────────────────────────────────────────────────────────

export interface FetchedEmployee {
  _id: string
  employeeID: string
  firstName?: string
  middleName?: string
  lastName?: string
  organizationCode?: string
  contractorCode?: string
  tenantCode?: string
  deployment?: Record<string, any>
}

export interface ShiftGroupOption {
  shiftGroupCode: string
  shiftGroupName: string
}

export interface ShiftOption {
  shiftCode: string
  shiftName: string
  shift: Record<string, unknown>
  grace: Record<string, unknown>
}

export interface EmployeeShiftHierarchyFilters {
  subsidiary?: string | string[]
  location?: string | string[]
  categories?: string | string[]
}

export interface UseEmployeeShiftGraphqlParams {
  tenantCode: string | null | undefined
  employeeId?: string | null
  shiftGroupCode?: string
  shiftGroupSearch?: string
  hierarchyFilters?: EmployeeShiftHierarchyFilters | null
}

export interface UseEmployeeShiftGraphqlResult {
  fetchedEmployee: FetchedEmployee | null
  shiftGroups: ShiftGroupOption[]
  shiftGroupsLoading: boolean
  shiftGroupsError: Error | undefined
  shiftOptions: ShiftOption[]
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function buildGrace(s: Record<string, unknown>): Record<string, unknown> {
  const nested = s.grace as Record<string, unknown> | undefined
  const src = nested ?? s
  return {
    inAheadMargin: src.inAheadMargin ?? 0,
    inAboveMargin: src.inAboveMargin ?? 0,
    outAheadMargin: src.outAheadMargin ?? 0,
    outAboveMargin: src.outAboveMargin ?? 0,
    lateInAllowedTime: src.lateInAllowedTime ?? 0,
    earlyOutAllowedTime: src.earlyOutAllowedTime ?? 0,
    graceIn: src.graceIn ?? 0,
    graceOut: src.graceOut ?? 0,
    minimumDurationForPresent: (src.minimumDurationForPresent as number) ?? 240,
    allowNormalComputation: src.allowNormalComputation ?? true,
  }
}

// ── Hook ──────────────────────────────────────────────────────────────────────
// Single call: POST /api/query/employeeDetails/shiftsAllocated
// Response: { shifts: [{ shiftCode, shiftName, shiftStart, shiftEnd, ... }], shiftGroups?: [...] }

export function useEmployeeShiftGraphql({
  tenantCode,
  employeeId,
  shiftGroupCode,
  shiftGroupSearch = "",
}: UseEmployeeShiftGraphqlParams): UseEmployeeShiftGraphqlResult {
  const enabled = Boolean(employeeId?.trim() && tenantCode?.trim())

  const { data, loading, error } = useGetRequest<any>({
    url: "employeeDetails/shiftsAllocated",
    method: "POST",
    attendance: false,
    data: {
      tenantCode: tenantCode?.trim() ?? "",
      organizationCode: tenantCode?.trim() ?? "",
      employeeID: employeeId?.trim() ?? "",
    },
    enabled,
  })

  const allShifts = useMemo((): Record<string, any>[] => {
    const raw = Array.isArray(data) ? data[0] : data
    return Array.isArray(raw?.shifts) ? raw.shifts : []
  }, [data])

  const shiftGroups = useMemo((): ShiftGroupOption[] => {
    const raw = Array.isArray(data) ? data[0] : data
    let groups: ShiftGroupOption[] = []

    if (Array.isArray(raw?.shiftGroups)) {
      groups = raw.shiftGroups.map((g: any) => ({
        shiftGroupCode: g.shiftGroupCode ?? g.code ?? "",
        shiftGroupName: g.shiftGroupName ?? g.name ?? g.shiftGroupCode ?? "",
      }))
    } else {
      // derive from the group fields carried on each shift
      const seen = new Map<string, ShiftGroupOption>()
      allShifts.forEach((s) => {
        const code = s.shiftGroupCode
        if (code && !seen.has(code)) {
          seen.set(code, { shiftGroupCode: code, shiftGroupName: s.shiftGroupName ?? code })
        }
      })
      groups = [...seen.values()]
    }

    const q = shiftGroupSearch.trim().toLowerCase()
    return q ? groups.filter((g) => g.shiftGroupName.toLowerCase().includes(q)) : groups
  }, [data, allShifts, shiftGroupSearch])

  const shiftOptions = useMemo((): ShiftOption[] => {
    if (!shiftGroupCode?.trim()) return []
    const hasGroupField = allShifts.some((s) => s.shiftGroupCode)
    return allShifts
      .filter((s) => !hasGroupField || s.shiftGroupCode === shiftGroupCode)
      .map((s) => ({
        shiftCode: s.shiftCode ?? "",
        shiftName: s.shiftName ?? "",
        shift: { ...s },
        grace: buildGrace(s),
      }))
  }, [allShifts, shiftGroupCode])

  return {
    fetchedEmployee: null,
    shiftGroups,
    shiftGroupsLoading: loading,
    shiftGroupsError: error ?? undefined,
    shiftOptions,
  }
}
