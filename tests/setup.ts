import { ReadableStream as NodeReadableStream } from 'node:stream/web'
import '@testing-library/jest-dom/vitest'

if (typeof globalThis.ReadableStream === 'undefined') {
  Object.defineProperty(globalThis, 'ReadableStream', {
    configurable: true,
    value: NodeReadableStream,
    writable: true,
  })
}
