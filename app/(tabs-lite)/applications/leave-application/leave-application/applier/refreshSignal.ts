// Set by the leave form after a successful submit; the list consumes it
// once when it regains focus, so it refetches only after a submit.
let submitted = false

export function markLeaveSubmitted() { submitted = true }

export function consumeLeaveSubmitted(): boolean {
  const v = submitted
  submitted = false
  return v
}
