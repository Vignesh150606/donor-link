/**
 * Where the main calls to action go. In Phase 1 there is no app yet, so "register" points at the
 * section that explains how DonorLink will work and says registration is not open. `demo` is the
 * practice demo (Phase 2). `register` stays '#how' on purpose: /app exists since Phase 3, but the
 * Register buttons switch to '/app' only after real Google sign-in has been tried with the owner's
 * client ID (D-28, A-29).
 */
export const routes = {
  register: '#how',
  check: '#check',
  demo: '/demo',
} as const;
