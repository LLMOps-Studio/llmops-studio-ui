import '@testing-library/jest-dom/vitest';

// The selected project of one test must not leak into the next.
afterEach(() => window.localStorage.clear());
