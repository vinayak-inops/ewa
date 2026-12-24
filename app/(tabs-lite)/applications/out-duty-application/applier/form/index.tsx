import { useLocalSearchParams, useRouter } from "expo-router"
import React from "react"
import { SelectedEmployeeProvider } from "@/hooks/selected-employee"
import { SelectEmployee } from "../../../../attendance/select-employee"
import { markOutDutySubmitted } from "../refreshSignal"
import OutDutyFormPopup from "./out-duty-form-popup"

const FORM = "/(tabs-lite)/applications/out-duty-application/applier/form"

/** Applying: choose whose out duty it is first (one employee opens automatically), then the form. */
export default function OutDutyFormPage() {
  const router = useRouter()
  const { employeeId } = useLocalSearchParams<{ employeeId?: string }>()

  if (!employeeId) {
    return (
      <SelectEmployee
        destination={FORM}
        subtitle="Apply out duty for a team member"
        cta="Continue to out duty"
      />
    )
  }

  return (
    <SelectedEmployeeProvider value={employeeId}>
      <OutDutyFormPopup
        onClose={() => router.navigate("/(tabs-lite)/applications/out-duty-application/applier" as any)}
        onSuccess={() => { markOutDutySubmitted() }}
      />
    </SelectedEmployeeProvider>
  )
}
