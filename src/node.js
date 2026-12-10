import * as zlib from 'node:zlib'
import { compressors as portable } from './compressors.js'

export * from './index.js'

/** @type {import('hyparquet').Compressors} */
export const compressors = {
  ...portable,
  GZIP: zlib.gunzipSync ? input => zlib.gunzipSync(input) : portable.GZIP,
  BROTLI: zlib.brotliDecompressSync ? input => zlib.brotliDecompressSync(input) : portable.BROTLI,
  ZSTD: zlib.zstdDecompressSync ? input => zlib.zstdDecompressSync(input) : portable.ZSTD,
}
