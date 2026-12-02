---
name: sec-tool-design
description: Use when building security analyst tools that accept input, call external APIs, or run commands. Enforces input allowlisting, no shell concatenation, environment secrets, timeouts and retries, and structured outputs.
---

# Security tool design

1. **Allowlist input.** Validate every field against a strict schema (type, length, pattern). Reject anything else. Never pass raw input to a shell, query, or file path.
2. **No shell concatenation.** Run external programs with `shell=False` and an argument list. Never build commands from strings.
3. **Secrets from the environment.** Read keys from environment variables or a secret manager. Never hard-code or log them.
4. **Timeouts and retries.** Every outbound call has a timeout, with bounded retries and backoff. Failures return a clear error, not a stack trace.
5. **Structured output.** Return JSON, with CSV on request. Include the input summary, source, timestamp, and result per item.
6. **Least privilege.** The tool's credentials can do only what the action needs.
