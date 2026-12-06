/**
 * Where the main calls to action go. In Phase 1 there is no app yet, so "register" points at the
 * section that explains how DonorLink will work and says registration is not open. Phase 2 points
 * `demo` at /demo and Phase 3 points `register` at /app.
 */
export const routes = {
  register: '#how',
  check: '#check',
} as const;
