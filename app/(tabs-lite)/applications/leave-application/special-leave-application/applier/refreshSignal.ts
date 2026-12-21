// Set by the special-leave form after a successful submit; the list consumes it
// once when it regains focus, so it refetches only after a submit.
let submitted = false

export function markSpecialLeaveSubmitted() { submitted = true }

export function consumeSpecialLeaveSubmitted(): boolean {
  const v = submitted
  submitted = false
  return v
}
