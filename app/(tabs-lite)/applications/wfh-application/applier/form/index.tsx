import { useRouter } from "expo-router"
import React from "react"
import { markWfhSubmitted } from "../refreshSignal"
import WfhFormPopup from "./wfh-form-popup"

export default function WfhFormPage() {
  const router = useRouter()

  return (
    <WfhFormPopup
      onClose={() => router.navigate("/(tabs-lite)/applications/wfh-application/applier" as any)}
      onSuccess={() => { markWfhSubmitted() }}
    />
  )
}
