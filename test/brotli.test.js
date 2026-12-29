import { Buffer } from 'buffer'
import fs from 'fs'
import zlib from 'zlib'
import { parquetRead, toJson } from 'hyparquet'
import { describe, expect, it } from 'vitest'
import { compressors, decompressBrotli } from '../src/index.js'

describe('brotli compressor', () => {
  it('returns all data when it is longer than outputLength', () => {
    const data = new Uint8Array(100000).map((_, i) => i * i % 251)
    const input = new Uint8Array(zlib.brotliCompressSync(data))
    expect(decompressBrotli(input, data.length)).toEqual(data)
    expect(decompressBrotli(input, 1000)).toEqual(data)
    expect(decompressBrotli(input, 0)).toEqual(data)
  })

  it('skips a metadata block larger than the output', () => {
    const input = Uint8Array.from([
      0x2c, 0x02, 1, 2, 3, 4, 5, // window bits 16, metadata block of 5 bytes
      0x10, 0x00, 0x08, 104, 105, 33, // uncompressed block of 3 bytes "hi!"
      0x03, // last empty block
    ])
    const expected = new Uint8Array(Buffer.from('hi!'))
    expect(new Uint8Array(zlib.brotliDecompressSync(input))).toEqual(expected)
    expect(decompressBrotli(input, 3)).toEqual(expected)
  })

  it('read brotli compressed parquet file brotli_compressed', async () => {
    const buffer = fs.readFileSync('test/files/brotli_compressed.parquet')
    const file = new Uint8Array(buffer).buffer
    const expected = fs.readFileSync('test/files/brotli_compressed.json').toString()

    await parquetRead({ file, compressors, onComplete: data => {
      expect(data.length).toBe(4)
      expect(toJson(data)).toEqual(JSON.parse(expected))
    } })
  })
})
