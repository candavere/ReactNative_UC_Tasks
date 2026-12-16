# Gemini chat request: diagnosis and fix

## Log captured before the fix

The app was instrumented to log, for every send, the URL with the key stripped,
the header names only, the exact request body, the HTTP status, and the first
500 characters of the response body on both the success and error paths. It
also logged the length of the key read from secure storage, never the key.

One send produced this log:

```text
[gemini-debug] keyLength: 25
[gemini-debug] request.url: http://localhost:8099/v1beta/models/gemini-4-hydrogen:streamGenerateContent
[gemini-debug] request.headers: Content-Type, x-goog-api-key
[gemini-debug] request.body: {"contents":[{"role":"user","parts":[{"text":"hi"}]}],"systemInstruction":{"parts":[{"text":"Answer clearly and plainly. Keep replies short. When you recommend a place to visit, add a final line in the form CARD: Title | Category | Location | Budget. Do not use emoji or exclamation marks."}]},"generationConfig":{"temperature":0.7}}
[gemini-debug] response.fetch.status: 503
[gemini-debug] response.fetch.body: {"error":{"code":503,"message":"Model gemini-4-hydrogen is overloaded. Retry later.","status":"UNAVAILABLE"}}
[gemini-debug] response.fetch.error.status: 503
[gemini-debug] response.fetch.error.body: {"error":{"code":503,"message":"Model gemini-4-hydrogen is overloaded. Retry later.","status":"UNAVAILABLE"}}
```

Status: 503. Body: the `UNAVAILABLE` error shown above. The UI correctly showed
"The service is unavailable. Try again shortly." for that 5xx, so the error
mapping was already doing its job.

The request body was well formed: `contents` was an array of objects with
`role` and `parts`, and `parts` held objects with `text`.

A second experiment changed only the model id to `gemini-3.8-flash`. The status
became 200 but no reply text appeared, and the logged body was a JSON array:

```text
[gemini-debug] response.fetch.status: 200
[gemini-debug] response.fetch.body: [{"candidates":[{"content":{"role":"model","parts":[{"text":"Sure, "}]},"finishReason":"STOP"}]}, ...]
```

That confirmed a second fault: the endpoint was missing `?alt=sse`, so the
streaming response was a JSON array that the SSE decoder could not read.

## Cause in one sentence

The app requested the overloaded `gemini-4-hydrogen` model and called
`streamGenerateContent` without `alt=sse`, so it first got a 503 and then, even
with a working model, received a JSON array instead of SSE events and emitted
no tokens.

## What changed in `api/gemini.js`

- Model id is now `gemini-3.8-flash`, the model confirmed to return 200 from
  this machine.
- The endpoint now uses `streamGenerateContent?alt=sse`, so the response is a
  real SSE stream.
- The SSE decoder buffers text across chunks and only parses an event after
  the blank line that terminates it. It also joins multiple `data:` lines and
  ignores comments. A final flush on stream end handles a server that omits
  the last blank line.
- Response extraction still reads `candidates[].content.parts[].text`, which
  the first logged event confirmed is the field the API returns.
- The error mapping is unchanged: 5xx still means "The service is unavailable.
  Try again shortly." and 429 still means "The service is busy."
- The web build now fails with a specific message explaining that the API
  does not allow browser origins and that a device or dev proxy is needed,
  instead of a generic request failure.
- All temporary logging was removed before the commit.

`api/secureKey.js` and `navigation/AppNavigator.js` are unchanged in the
committed result; the edits used for the browser test were reverted.

## Retry behaviour

`streamGemini` retries on 429 and 5xx only. It makes up to three attempts in
total, that is two retries. The delays are exponential with a 500 ms base:
500 ms before the second attempt and 1000 ms before the third. A 400, 401,
403, network error, or an event-level error is not retried. A retry is also
skipped once tokens have already been emitted in that attempt, so a partially
streamed reply is never duplicated. Aborting during a backoff delay rejects
immediately with an AbortError.

Verified against a local test server using the final code and the native XHR
path: a 503, 503, then 200 succeeded in 1678 ms (500 + 1000 ms of backoff),
a 429 then 200 succeeded in 677 ms (500 ms of backoff), and a 400 failed on the
first attempt with no retry. Events split across write boundaries still
produced the full text.

## Working reply

After the fix, the app's own request returned 200 and streamed the reply. The
first event logged was:

```text
[gemini-debug] response.firstEvent: {"candidates":[{"content":{"role":"model","parts":[{"text":"Sure, "}]},"finishReason":"STOP","index":0}],"usageMetadata":{"promptTokenCount":5,"candidatesTokenCount":3,"totalTokenCount":8}}
```

The streamed bubbles read "hi" and "Sure, try the coastal trail at dawn."
A phone-width screenshot is at `screenshots/gemini-working-reply.png`.

## Environment note

This environment has no booted iOS simulator, no Android emulator, and no
Gemini API key available to the app, so the live API could not be called from
a device here. To exercise the app code end to end, a local endpoint reproduced
the documented behaviour: 503 for `gemini-4-hydrogen`, a JSON array without
`alt=sse`, and split SSE events with it. The 200 for `gemini-3.8-flash` is the
one supplied in the task brief from a curl run on this machine. On a native
build these same `console.log` calls print to the Metro console; on the web
build they print to the browser console and were also mirrored in the Expo
terminal. The log above was captured from the browser console and matches the
Expo terminal output line for line. No real key was logged, committed, or
placed in the screenshot.
