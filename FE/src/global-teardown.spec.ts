// Global test isolation guard.
//
// Several specs write to localStorage/sessionStorage (auth tokens, launcher
// entry flag, settings…). Because Karma runs specs in a random order, any key
// left behind leaks into later specs and makes assertions about "initial"
// state flaky (e.g. authGuard finding a stray refresh token, MainLayout seeing
// a stale launcher-entry flag). Clearing both stores after every test keeps
// each spec hermetic regardless of execution order.
afterEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});
