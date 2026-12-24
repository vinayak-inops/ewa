import { useLocalSearchParams, useRouter } from "expo-router"
import React from "react"
import { SelectedEmployeeProvider } from "@/hooks/selected-employee"
import { SelectEmployee } from "../../../../attendance/select-employee"
import { markEncashmentSubmitted } from "../refreshSignal"
import EncashmentFormPopup from "./encashment-form-popup"

const APPLIER = "/(tabs-lite)/applications/encashment-application/applier"
const FORM = "/(tabs-lite)/applications/encashment-application/applier/form"

/** Applying: choose whose encashment it is first (one employee opens automatically), then the form. */
export default function EncashmentFormPage() {
  const router = useRouter()
  const { employeeId } = useLocalSearchParams<{ employeeId?: string }>()

  if (!employeeId) {
    return (
      <SelectEmployee
        destination={FORM}
        subtitle="Apply encashment for a team member"
        cta="Continue to encashment"
      />
    )
  }

  return (
    <SelectedEmployeeProvider value={employeeId}>
      <EncashmentFormPopup
        isOpen={true}
        onClose={() => router.navigate(APPLIER as any)}
        onSubmit={() => { markEncashmentSubmitted() }}
      />
    </SelectedEmployeeProvider>
  )
}
