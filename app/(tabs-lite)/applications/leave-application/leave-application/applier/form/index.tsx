import { useLocalSearchParams, useRouter } from "expo-router"
import React from "react"
import { SelectedEmployeeProvider } from "@/hooks/selected-employee"
import { SelectEmployee } from "../../../../../attendance/select-employee"
import { markLeaveSubmitted } from "../refreshSignal"
import NewTimeAwayFormModal from "./NewTimeAwayFormModal"

const FORM = "/(tabs-lite)/applications/leave-application/leave-application/applier/form"

/** Applying: choose whose leave it is first (one employee opens automatically), then the form. */
export default function LeaveFormPage() {
  const router = useRouter()
  const { employeeId } = useLocalSearchParams<{ employeeId?: string }>()

  if (!employeeId) {
    return (
      <SelectEmployee
        destination={FORM}
        subtitle="Apply leave for a team member"
        cta="Continue to leave"
      />
    )
  }

  return (
    <SelectedEmployeeProvider value={employeeId}>
      <NewTimeAwayFormModal
        isOpen={true}
        onClose={() => router.navigate("/(tabs-lite)/applications/leave-application?application=leave&mode=applier" as any)}
        onSuccess={() => { markLeaveSubmitted() }}
      />
    </SelectedEmployeeProvider>
  )
}
