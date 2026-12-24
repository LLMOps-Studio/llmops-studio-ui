import { configure } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';

// The selected project of one test must not leak into the next.
afterEach(() => window.localStorage.clear());

// The test files run in parallel: on a busy machine the first page of a file
// takes more than the default second.
configure({ asyncUtilTimeout: 5000 });
