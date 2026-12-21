import { useRouter } from "expo-router"
import React from "react"
import WfhFormPopup from "./wfh-form-popup"

export default function WfhFormPage() {
  const router = useRouter()

  return (
    <WfhFormPopup
      onClose={() => router.back()}
      onSuccess={() => router.back()}
    />
  )
}
