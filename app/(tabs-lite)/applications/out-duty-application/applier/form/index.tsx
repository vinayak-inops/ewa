import { useRouter } from "expo-router"
import React from "react"
import { markOutDutySubmitted } from "../refreshSignal"
import OutDutyFormPopup from "./out-duty-form-popup"

export default function OutDutyFormPage() {
  const router = useRouter()

  return (
    <OutDutyFormPopup
      onClose={() => router.navigate("/(tabs-lite)/applications/out-duty-application/applier" as any)}
      onSuccess={() => { markOutDutySubmitted() }}
    />
  )
}
