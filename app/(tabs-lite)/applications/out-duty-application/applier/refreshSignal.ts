// Set by the out-duty form after a successful submit; the list consumes it
// once when it regains focus, so it refetches only after a submit.
let submitted = false

export function markOutDutySubmitted() { submitted = true }

export function consumeOutDutySubmitted(): boolean {
  const v = submitted
  submitted = false
  return v
}
