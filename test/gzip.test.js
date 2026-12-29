import { Buffer } from 'buffer'
import fs from 'fs'
import zlib from 'zlib'
import { parquetRead, toJson } from 'hyparquet'
import { describe, expect, it } from 'vitest'
import { gunzip } from '../src/gzip.js'
import { compressors } from '../src/index.js'

describe('gzip compressor', () => {
  it('grows the output within a single literal-only Huffman block', () => {
    const length = 140000
    // Final fixed block, repeated literal A, then the seven-bit end code.
    const input = new Uint8Array(length + 2)
    input[0] = 0x73
    input.fill(0x74, 1, length)
    input[length] = 0x04
    const output = gunzip(input)
    expect(output.length).toBe(length)
    expect(output).toEqual(new Uint8Array(length).fill(65))
  })

  it('grows the output when outputIndex starts beyond the initial buffer', () => {
    const length = 3000
    const outputIndex = 2000
    // Final fixed block, repeated literal A, then the seven-bit end code.
    const input = new Uint8Array(length + 2)
    input[0] = 0x73
    input.fill(0x74, 1, length)
    input[length] = 0x04
    const expected = new Uint8Array(outputIndex + length)
    expected.fill(65, outputIndex)
    expect(gunzip(input, undefined, 0, outputIndex)).toEqual(expected)
  })

  it('keeps the output length at outputIndex when nothing is emitted', () => {
    const expected = new Uint8Array(2000)
    // empty final fixed block
    expect(gunzip(new Uint8Array([0x03, 0x00]), undefined, 0, 2000)).toEqual(expected)
    // empty input
    expect(gunzip(new Uint8Array(0), undefined, 0, 2000)).toEqual(expected)
  })

  it('read empty gzip data', () => {
    const input = new Uint8Array(0)
    const output = new Uint8Array(0)
    gunzip(input, output)
  })

  it('read empty gzip block', () => {
    const input = zlib.gzipSync(new Uint8Array(0))
    const output = new Uint8Array(0)
    expect(gunzip(input, output)).toEqual(output)
  })

  it('read gzip block', () => {
    const input = new Uint8Array([31, 139, 8, 0, 77, 204, 77, 102, 0, 3, 227, 230, 22, 83, 4, 0, 117, 18, 225, 170, 4, 0, 0, 0])
    const output = new Uint8Array(4)
    gunzip(input, output)
    expect(output).toEqual(new Uint8Array([11, 11, 22, 33]))
  })

  it('read gzip repeated block', () => {
    const input = new Uint8Array([
      31, 139, 8, 0, 142, 75, 78, 102,
      0, 3, 237, 192, 1, 13, 0, 0,
      0, 194, 160, 62, 246, 15, 104, 143,
      15, 6, 0, 0, 0, 0, 0, 0,
      0, 0, 0, 1, 7, 69, 96, 68,
      21, 16, 39, 0, 0,
    ])
    const output = new Uint8Array(10000)
    gunzip(input, output)
    expect(output).toEqual(new Uint8Array(new Array(10000).fill(42)))
  })

  it('read gzip block with extra field', () => {
    const input = new Uint8Array([
      31, 139, 8, 4, 0, 0, 0, 0, 0, 255, 6, 0, 65, 66, 2, 0, 1, 2, // header with FEXTRA
      227, 230, 22, 83, 4, 0, 117, 18, 225, 170, 4, 0, 0, 0,
    ])
    expect(gunzip(input)).toEqual(new Uint8Array([11, 11, 22, 33]))
  })

  it('throw error on invalid gzip data', () => {
    const input = new Uint8Array([31, 139, 8, 4, 0, 0, 0, 0, 0, 255, 255, 0, 0, 0, 0, 0, 0])
    const output = new Uint8Array(4)
    expect(() => gunzip(input, output)).toThrow('unexpected EOF')
  })

  it('read gzip compressed parquet file', async () => {
    const buffer = fs.readFileSync('test/files/concatenated_gzip_members.parquet')
    const file = new Uint8Array(buffer).buffer
    const expected = fs.readFileSync('test/files/concatenated_gzip_members.json').toString()

    await parquetRead({ file, compressors, onComplete: data => {
      expect(data.length).toBe(513)
      expect(toJson(data)).toEqual(JSON.parse(expected))
    } })
  })

  it('read gzip with unknown length', () => {
    const input = new Uint8Array([31, 139, 8, 0, 77, 204, 77, 102, 0, 3, 227, 230, 22, 83, 4, 0, 117, 18, 225, 170, 4, 0, 0, 0])
    const resized = gunzip(input)
    expect(resized).toEqual(new Uint8Array([11, 11, 22, 33]))
  })

  it('gzip raw deflate stream (from avro)', () => {
    const input = new Uint8Array([
      13, 200, 193, 13, 130, 48, 20, 0,
      208, 210, 113, 76, 190, 191, 41, 173,
      5, 183, 249, 45, 63, 194, 161, 208,
      180, 128, 113, 19, 227, 213, 33, 188,
      58, 5, 94, 117, 3, 71, 208, 119, 124,
      207, 170, 212, 116, 68, 236, 47, 137,
      115, 162, 76, 17, 134, 192, 158, 243,
      9, 207, 148, 185, 159, 150, 194, 232,
      151, 113, 28, 184, 96, 228, 153, 58,
      154, 9, 169, 177, 173, 171, 217, 128,
      81, 170, 5, 19, 60, 65, 227, 44,
      131, 213, 174, 33, 29, 14, 74, 187,
      14, 162, 218, 211, 154, 167, 45, 9,
      33, 229, 245, 241, 250, 188, 111, 219,
      253, 91, 73, 33, 118, 255, 17, 63,
    ])
    const expected = new Uint8Array([
      192, 1, 115, 51, 97, 58, 47, 47,
      104, 121, 112, 101, 114, 112, 97, 114,
      97, 109, 45, 105, 99, 101, 98, 101,
      114, 103, 47, 119, 97, 114, 101, 104,
      111, 117, 115, 101, 47, 98, 117, 110,
      110, 105, 101, 115, 47, 109, 101, 116,
      97, 100, 97, 116, 97, 47, 97, 56,
      53, 57, 55, 51, 101, 52, 45, 52,
      48, 48, 57, 45, 52, 99, 98, 97,
      45, 56, 55, 53, 101, 45, 53, 50,
      55, 56, 97, 50, 99, 54, 48, 50,
      55, 100, 45, 109, 48, 46, 97, 118,
      114, 111, 214, 112, 0, 0, 2, 2,
      152, 183, 215, 225, 224, 154, 214, 163,
      240, 1, 2, 0, 0, 42, 0, 0,
      2, 0,
    ])

    const output = gunzip(input)
    expect(output).toEqual(expected)
  })

  it('raw deflate stream with stored blocks (from iceberg-go avro)', () => {
    const b64 = 'FM7BTcQwEEBR4y7oYIU0mWSTdbKhGseeeCMcjWVPkCiDLqgACbjTCZw4IXHissrx61/ei76IpDIiFuFsA1WBOUSyaSmV4xWLjRCIIVNiECoC0+YeSPaBkpcUqeBKYr0Vi55S5Cdo+vPJNH3bn4/dcGqPdV1DQzR5M3gwjgbo5qYFa0wHrvU0z109m87B2lT2MfPP+41SWn+//X58fv3939/tpbTSh107IqYtx4pzQO9Q9KHYuLLfIo2IYZHLNlVOvT7fKqW0ugYAAP//'
    const input = new Uint8Array(Buffer.from(b64, 'base64'))
    const expected = new Uint8Array(zlib.inflateRawSync(input))
    expect(expected.length).toBe(227)
    expect(gunzip(input)).toEqual(expected)
  })

  it('raw deflate stream with only stored blocks', () => {
    const data = new Uint8Array(100000).map((_, i) => i * 7919 % 251)
    const input = new Uint8Array(zlib.deflateRawSync(data, { level: 0 }))
    expect(gunzip(input)).toEqual(data)
  })

  it('short raw deflate stream', () => {
    const input = new Uint8Array(zlib.deflateRawSync(new Uint8Array([1, 2, 3])))
    expect(input.length).toBeLessThan(8)
    expect(gunzip(input)).toEqual(new Uint8Array([1, 2, 3]))
  })

  it('concatenated gzip members with unknown length', () => {
    const a = new Uint8Array(200000).map((_, i) => i % 13)
    const b = new Uint8Array(300000).map((_, i) => i * 31 % 17)
    const input = new Uint8Array(Buffer.concat([zlib.gzipSync(a), zlib.gzipSync(b)]))
    const expected = new Uint8Array(Buffer.concat([a, b]))
    expect(gunzip(input)).toEqual(expected)
    expect(gunzip(input, new Uint8Array(500000))).toEqual(expected)
  })

  it.each([0, 6])('writes until the output is full at level %i', level => {
    const data = new Uint8Array(200000).map((_, i) => i * i % 251)
    const input = new Uint8Array(zlib.gzipSync(data, { level }))
    for (const length of [0, 1, 1000, 65535, 65536, 199999]) {
      expect(gunzip(input, new Uint8Array(length))).toEqual(data.subarray(0, length))
    }
  })

  it('rejects a truncated gzip footer', () => {
    const member = zlib.gzipSync(new Uint8Array([1, 2, 3]))
    for (let missing = 1; missing <= 8; missing++) {
      const input = member.subarray(0, member.length - missing)
      expect(() => gunzip(input)).toThrow('unexpected EOF')
      expect(() => gunzip(input, new Uint8Array(3))).toThrow('unexpected EOF')
    }
  })

  it('ignore trailing data after gzip member', () => {
    const data = new Uint8Array([11, 11, 22, 33])
    const input = new Uint8Array(Buffer.concat([zlib.gzipSync(data), new Uint8Array(16)]))
    expect(gunzip(input)).toEqual(data)
  })
})
