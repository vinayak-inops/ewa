import { useRouter } from "expo-router"
import React from "react"
import EncashmentFormPopup from "./encashment-form-popup"

export default function EncashmentFormPage() {
  const router = useRouter()

  return (
    <EncashmentFormPopup
      isOpen={true}
      onClose={() => router.back()}
      onSubmit={() => router.back()}
    />
  )
}
