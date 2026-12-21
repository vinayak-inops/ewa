// Set by the punch form after a successful submit; the list consumes it
// once when it regains focus, so it refetches only after a submit.
let submitted = false

export function markPunchSubmitted() { submitted = true }

export function consumePunchSubmitted(): boolean {
  const v = submitted
  submitted = false
  return v
}
