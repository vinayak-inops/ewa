import { useRouter } from "expo-router"
import React from "react"
import { markEncashmentSubmitted } from "../refreshSignal"
import EncashmentFormPopup from "./encashment-form-popup"

export default function EncashmentFormPage() {
  const router = useRouter()

  return (
    <EncashmentFormPopup
      isOpen={true}
      onClose={() => router.navigate("/(tabs-lite)/applications/encashment-application/applier" as any)}
      onSubmit={() => { markEncashmentSubmitted() }}
    />
  )
}
