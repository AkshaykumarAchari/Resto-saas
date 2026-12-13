# Step 4A-F3 Remediation V3 error disposition

This matrix defines the response dispositions to test before changing the transport. The server generates the same failure envelopes and acknowledgement payloads used by V2. A Socket.IO response is classified from its original fields. The display fallback is applied after the classification.

| Input | Handshake `connect_error.data` | Established `join_error` |
| --- | --- | --- |
| No payload | Treat absent `data` as a network error and re-verify the original session through bounded recovery. | An absent payload terminates the affected socket. The valid HTTP session is retained. |
| Null, primitive, array, or explicit `ok` other than `false` | Terminate the attempted connection without retry or session invalidation. | Terminate the affected socket, cancel retries, retain the current HTTP session and allow server presence cleanup. |
| Missing, null, string, empty, boolean, fractional or zero status, or a number outside 400–599 | Treat as a malformed protocol reply and stop. | Treat as a malformed protocol reply and stop, including when the scope says `operation`. |
| Operation scope with explicit numeric 400, 403, 404 or 409 | A structured handshake refusal is definitive even if extra scope information is present. | Preserve an already connected, eligible session and its room. Report the refusal. Never retry the command. |
| Other valid numeric error outside the preservation and temporary sets | Definitive. Preserve the original supplied status and invalidate the matching session only on 401. | Definitive. A valid 401 invalidates only the matching session. Operation-scoped 429 and 500 are examples of statuses that terminate the transport. |
| Room or authority denial | Handshake rejection has no scope requirement. | Stop on definitive denial. A valid authority 401 invalidates the matching session. |
| Missing scope with an otherwise valid error | Expected handshake shape. | Never qualifies as an operation refusal. A numeric 502/503/504 may still trigger V2-compatible re-verification. A well-formed legacy 401 still invalidates the matching session. |
| Unknown scope or incorrectly typed scope | The handshake does not use scope to decide disposition. | Treat as malformed, even if the packet supplies 401 or 503. Stop the socket and retain the current HTTP session. |
| Explicit numeric 502, 503 or 504 in a valid envelope | Close the affected transport and re-verify its original credentials using the existing bounded backoff. | Same. Recognized scope and the supported absent-scope fallback permit re-verification. No already-joined connection is preserved. |
| Absent, empty or incorrectly typed code or message | Use safe display text. Status still determines the disposition. | Use safe display text only after checking shape, original status and scope. Invalid display fields never supply authority or status. |
| Ordinary transport disconnect | Existing recovery re-verifies the original session. | Existing recovery re-verifies the original session. A pending temporary retry remains coordinated with the disconnect. |

A malformed packet carries no session invalidation authority. A terminal protocol failure closes the affected socket and removes its live presence using the existing server disconnect lifecycle. Unchanged, server-confirmed room and tenant rules apply after every successful retry. The transport keeps the original session binding and absolute deadline, and it never replays a rejected or new mutation. [V2 disposition and server producers](../step-4a-f3-remediation-v2/error-disposition.md)

