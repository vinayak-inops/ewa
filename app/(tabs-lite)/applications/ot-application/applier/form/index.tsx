import { useLocalSearchParams, useRouter } from "expo-router"
import React from "react"
import { SelectedEmployeeProvider } from "@/hooks/selected-employee"
import { SelectEmployee } from "../../../../attendance/select-employee"
import { markOtSubmitted } from "../refreshSignal"
import OtFormPopup from "./ot-form-popup"

const FORM = "/(tabs-lite)/applications/ot-application/applier/form"

/** Applying: choose whose overtime it is first (one employee opens automatically), then the form. */
export default function OtFormPage() {
  const router = useRouter()
  const { employeeId } = useLocalSearchParams<{ employeeId?: string }>()

  if (!employeeId) {
    return (
      <SelectEmployee
        destination={FORM}
        subtitle="Apply overtime for a team member"
        cta="Continue to overtime"
      />
    )
  }

  return (
    <SelectedEmployeeProvider value={employeeId}>
      <OtFormPopup
        onClose={() => router.navigate("/(tabs-lite)/applications/ot-application/applier" as any)}
        onSuccess={() => { markOtSubmitted() }}
      />
    </SelectedEmployeeProvider>
  )
}
