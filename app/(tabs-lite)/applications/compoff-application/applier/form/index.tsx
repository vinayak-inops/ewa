import { useLocalSearchParams, useRouter } from "expo-router"
import React from "react"
import { SelectedEmployeeProvider } from "@/hooks/selected-employee"
import { SelectEmployee } from "../../../../attendance/select-employee"
import { markCompoffSubmitted } from "../refreshSignal"
import CompoffFormPopup from "./compoff-form-popup"

const APPLIER = "/(tabs-lite)/applications/compoff-application/applier"
const FORM = "/(tabs-lite)/applications/compoff-application/applier/form"

/** Applying: choose whose comp off it is first (one employee opens automatically), then the form. */
export default function CompoffFormPage() {
  const router = useRouter()
  const { employeeId } = useLocalSearchParams<{ employeeId?: string }>()

  if (!employeeId) {
    return (
      <SelectEmployee
        destination={FORM}
        subtitle="Apply comp off for a team member"
        cta="Continue to comp off"
      />
    )
  }

  return (
    <SelectedEmployeeProvider value={employeeId}>
      <CompoffFormPopup
        onClose={() => router.navigate(APPLIER as any)}
        onSuccess={() => { markCompoffSubmitted() }}
      />
    </SelectedEmployeeProvider>
  )
}
