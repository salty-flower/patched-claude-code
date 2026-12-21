export function fail(message: string): never {
  throw new Error(message)
}

export function check(condition: unknown, message: string): asserts condition {
  if (!condition) fail(message)
}

export function readU64(buf: Buffer, offset: number): number {
  const value = buf.readBigUInt64LE(offset)
  check(value <= BigInt(Number.MAX_SAFE_INTEGER), `u64 at ${offset} exceeds safe integer`)
  return Number(value)
}

export function writeU64(buf: Buffer, value: number, offset: number): void {
  buf.writeBigUInt64LE(BigInt(value), offset)
}

export function sha256(data: Buffer): string {
  return new Bun.CryptoHasher("sha256").update(data).digest("hex")
}
