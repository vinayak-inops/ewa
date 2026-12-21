import { useRouter } from "expo-router"
import React from "react"
import { markOtSubmitted } from "../refreshSignal"
import OtFormPopup from "./ot-form-popup"

export default function OtFormPage() {
  const router = useRouter()

  return (
    <OtFormPopup
      onClose={() => router.navigate("/(tabs-lite)/applications/ot-application/applier" as any)}
      onSuccess={() => { markOtSubmitted() }}
    />
  )
}
