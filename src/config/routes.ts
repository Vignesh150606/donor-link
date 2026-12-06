/**
 * Where the main calls to action go. In Phase 1 there is no app yet, so "register" points at the
 * section that explains how DonorLink will work and says registration is not open. `demo` is the
 * practice demo (Phase 2). Phase 3 points `register` at /app.
 */
export const routes = {
  register: '#how',
  check: '#check',
  demo: '/demo',
} as const;
