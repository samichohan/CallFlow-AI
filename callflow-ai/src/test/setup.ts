// Test setup file for Vitest
import { beforeAll, afterAll, afterEach } from 'vitest';
import { TextEncoder, TextDecoder } from 'node:util';

// Polyfill TextEncoder/TextDecoder for jsdom
Object.assign(globalThis, {
  TextEncoder,
  TextDecoder,
});

beforeAll(() => {
  console.log('Setting up test environment...');
});

afterEach(() => {
  // Clean up after each test
});

afterAll(() => {
  console.log('Cleaning up test environment...');
});