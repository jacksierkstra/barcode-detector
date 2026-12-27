// The one Node API in use. Declared here so that the build does not need @types/node.
declare module 'node:fs/promises' {
  export function readFile(file: URL): Promise<Uint8Array<ArrayBuffer>>
}
