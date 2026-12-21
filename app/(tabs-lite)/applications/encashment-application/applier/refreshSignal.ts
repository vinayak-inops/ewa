// Set by the encashment form after a successful submit; the list consumes it
// once when it regains focus, so it refetches only after a submit.
let submitted = false

export function markEncashmentSubmitted() { submitted = true }

export function consumeEncashmentSubmitted(): boolean {
  const v = submitted
  submitted = false
  return v
}
