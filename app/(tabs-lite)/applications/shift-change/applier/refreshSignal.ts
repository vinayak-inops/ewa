// Set by the shift-change form after a successful submit; the list consumes it
// once when it regains focus, so it refetches only after a submit.
let submitted = false

export function markShiftSubmitted() { submitted = true }

export function consumeShiftSubmitted(): boolean {
  const v = submitted
  submitted = false
  return v
}
