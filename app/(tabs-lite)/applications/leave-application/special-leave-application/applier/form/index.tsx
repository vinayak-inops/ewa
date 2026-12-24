import { useLocalSearchParams, useRouter } from "expo-router"
import React from "react"
import { SelectedEmployeeProvider } from "@/hooks/selected-employee"
import { SelectEmployee } from "../../../../../attendance/select-employee"
import { markSpecialLeaveSubmitted } from "../refreshSignal"
import SpecialLeaveFormPopup from "./SpecialLeaveFormPopup"

const FORM = "/(tabs-lite)/applications/leave-application/special-leave-application/applier/form"

/** Applying: choose whose special leave it is first (one employee opens automatically), then the form. */
export default function SpecialLeaveFormPage() {
  const router = useRouter()
  const { employeeId } = useLocalSearchParams<{ employeeId?: string }>()

  if (!employeeId) {
    return (
      <SelectEmployee
        destination={FORM}
        subtitle="Apply special leave for a team member"
        cta="Continue to special leave"
      />
    )
  }

  return (
    <SelectedEmployeeProvider value={employeeId}>
      <SpecialLeaveFormPopup
        isOpen={true}
        onClose={() => router.navigate("/(tabs-lite)/applications/leave-application?application=special&mode=applier" as any)}
        onSuccess={() => { markSpecialLeaveSubmitted() }}
      />
    </SelectedEmployeeProvider>
  )
}
