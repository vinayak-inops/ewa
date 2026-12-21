// Set by the OT form after a successful submit; the list consumes it
// once when it regains focus, so it refetches only after a submit.
let submitted = false

export function markOtSubmitted() { submitted = true }

export function consumeOtSubmitted(): boolean {
  const v = submitted
  submitted = false
  return v
}
