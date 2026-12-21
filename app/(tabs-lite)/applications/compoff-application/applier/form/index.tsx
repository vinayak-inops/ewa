import { useRouter } from "expo-router"
import React from "react"
import { markCompoffSubmitted } from "../refreshSignal"
import CompoffFormPopup from "./compoff-form-popup"

export default function CompoffFormPage() {
  const router = useRouter()

  return (
    <CompoffFormPopup
      onClose={() => router.navigate("/(tabs-lite)/applications/compoff-application/applier" as any)}
      onSuccess={() => { markCompoffSubmitted() }}
    />
  )
}
