import { useRouter } from "expo-router"
import React from "react"
import { markPunchSubmitted } from "../refreshSignal"
import PunchFormPopup from "./punch-form-popup"

export default function PunchFormPage() {
  const router = useRouter()

  return (
    <PunchFormPopup
      onClose={() => router.navigate("/(tabs-lite)/applications/punch-application/applier" as any)}
      prefillEmployeeId=""
      prefillDate=""
      onSuccess={() => { markPunchSubmitted() }}
    />
  )
}
