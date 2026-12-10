import { Buffer } from 'node:buffer'
import * as zlib from 'node:zlib'
import { compressors } from 'hyparquet-compressors'
import { expect, it } from 'vitest'
import { compressors as portable } from '../src/compressors.js'

it('selects available Node decoders through the package entry point', () => {
  const page = Uint8Array.of(3, 1, 4)
  /** @type {Array<['GZIP' | 'BROTLI' | 'ZSTD', (input: Uint8Array) => Uint8Array]>} */
  const codecs = [
    ['GZIP', zlib.gzipSync],
    ['BROTLI', zlib.brotliCompressSync],
    ['ZSTD', zlib.zstdCompressSync],
  ]
  for (const [codec, compress] of codecs) {
    const decode = compressors[codec]
    if (!decode) throw new Error(`Missing decoder for ${codec}`)
    if (compress) {
      const output = decode(compress(page), page.length)
      expect(Buffer.isBuffer(output)).toBe(true)
      expect([...output]).toEqual([...page])
    } else {
      expect(decode).toBe(portable[codec])
    }
  }
})
