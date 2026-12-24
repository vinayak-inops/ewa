import { useLocalSearchParams, useRouter } from "expo-router"
import React from "react"
import { SelectedEmployeeProvider } from "@/hooks/selected-employee"
import { SelectEmployee } from "../../../../attendance/select-employee"
import { markEditPunchSubmitted } from "../refreshSignal"
import AttendancePunchPanel from "./AttendancePunchPanel"

const APPLIER = "/(tabs-lite)/applications/edit-punch/applier"
const FORM = "/(tabs-lite)/applications/edit-punch/applier/form"

/** Applying: choose whose punches to correct first (one employee opens automatically), then the form. */
export default function EditPunchFormPage() {
  const router = useRouter()
  const { employeeId } = useLocalSearchParams<{ employeeId?: string }>()

  if (!employeeId) {
    return (
      <SelectEmployee
        destination={FORM}
        subtitle="Correct punches for a team member"
        cta="Continue to edit punch"
      />
    )
  }

  return (
    <SelectedEmployeeProvider value={employeeId}>
      <AttendancePunchPanel
        onClose={() => router.navigate(APPLIER as any)}
        onSuccess={() => { markEditPunchSubmitted(); router.navigate(APPLIER as any) }}
      />
    </SelectedEmployeeProvider>
  )
}
