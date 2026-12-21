// Set by the edit-punch form after a successful submit; the list consumes it
// once when it regains focus, so it refetches only after a submit.
let submitted = false

export function markEditPunchSubmitted() { submitted = true }

export function consumeEditPunchSubmitted(): boolean {
  const v = submitted
  submitted = false
  return v
}
