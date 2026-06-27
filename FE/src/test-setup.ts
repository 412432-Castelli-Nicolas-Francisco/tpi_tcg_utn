// Polyfill for libraries (e.g. sockjs-client) that reference Node.js `global` in browser/Karma
(window as unknown as Record<string, unknown>)['global'] = window;
