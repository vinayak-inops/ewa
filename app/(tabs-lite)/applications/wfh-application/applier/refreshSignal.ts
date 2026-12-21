// Set by the WFH form after a successful submit; the list consumes it
// once when it regains focus, so it refetches only after a submit.
let submitted = false

export function markWfhSubmitted() { submitted = true }

export function consumeWfhSubmitted(): boolean {
  const v = submitted
  submitted = false
  return v
}
