import { useRouter } from "expo-router"
import React from "react"
import SpecialLeaveFormPopup from "./SpecialLeaveFormPopup"

export default function SpecialLeaveFormPage() {
  const router = useRouter()

  return (
    <SpecialLeaveFormPopup
      isOpen={true}
      onClose={() => router.back()}
      onSuccess={() => router.back()}
    />
  )
}
