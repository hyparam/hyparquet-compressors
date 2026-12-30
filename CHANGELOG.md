# Changelog

## [1.1.6]
 - Fix snappy returning stale memory when the length header does not match (hysnappy 1.1.2)

## [1.1.5]
 - Fix lz4 decoding of an empty block (#7)

## [1.1.4]
 - Grow the output buffer for deflate literals (#6)
 - Fix gunzip on raw deflate with stored blocks (#4)

## [1.1.3]
 - Fix gzip FEXTRA length offset (#3)

## [1.1.2]
 - Fix lz4 match length extensions
 - Fix decompressZstd type signature

## [1.1.1]
 - Handle raw deflate streams in gzip

## [1.1.0]
 - Export individual decompressors for smaller bundles
 - Resizable gzip output buffer

## [1.0.1]
 - Internal changes only

## [1.0.0]
 - Native gzip and brotli decompression
 - Snappy, gzip, brotli, zstd, lz4, and lz4_raw support for hyparquet
