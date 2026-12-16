# Two Claude Code 2.1.347 executables on shared Linux storage

## Storage sharing and runtime independence

Both the stock Linux x64 executable and the local preload marker fixture ran from shared backing blocks.
Each still opened its own complete ELF file.
The marker appeared only in the marker build.
This removes the [userspace file server](2026-12-16-aot-split-view.md) from the experiment.
It leaves the [external runtime compatibility problem](2026-12-16-bun-runtime-candidates.md) open.

The two files contain the same application machine code and derive from one upstream build.
Nothing here establishes sharing across upstream versions, a common process, shared resident memory,
a swappable Bun executable or a general loader for external AOT programs.

## Inputs and range selection

Use the two [hash-pinned Linux fixtures](2026-12-16-aot-runtime-probes.md#artifact-and-observation-limits).
The stock file has 313,025,280 bytes and the marker file has 313,025,720.
The first 85,745,664 bytes include ten differing bytes of ELF metadata, all in the first page.
A whole-prefix substitution would therefore lose part of the file's layout.
Comparing 4 KiB pages gave three equal runs, with exclusive end offsets.

| Start | End | Shared bytes |
| ---: | ---: | ---: |
| 4,096 | 85,745,664 | 85,741,568 |
| 85,749,760 | 85,762,048 | 12,288 |
| 85,766,144 | 312,950,784 | 227,184,640 |

The [reproduction tool](../../tools/debug/check-aot-sharing.nu) checks the two input digests,
creates copies in a fresh private directory under `staging/`, and verifies both logical output digests.
It neither mounts filesystems nor launches executables.
The local inputs are `staging/2.1.347/platform-merge/linux-x64/claude` and `staging/flash-347/claude.probe`.
Only the script and this record belong in Git.

## Btrfs local execution

Run `nix shell nixpkgs#xfsprogs nixpkgs#btrfs-progs --command nu tools/debug/check-aot-sharing.nu`
on Btrfs with GNU coreutils.
The output executables are `inputs/stock/claude` and `inputs/marker/claude` under the reported directory.
The tool starts from independent copies and requests kernel comparison and deduplication of the three runs.
It checks stderr and the deduplicated byte count because an extent mismatch returned status zero from xfs_io.
A deliberately unequal test page reproduced the refusal.

Before deduplication, `btrfs filesystem du --raw` reported each copy as entirely exclusive.
Afterwards it reported 312,938,496 shared bytes and 90,112 exclusive bytes for the marker copy.
These are filesystem extent figures for this pair, excluding unrelated files and filesystem metadata.
The exclusive figure does not measure the physical disk space needed for a release or the cost of a version upgrade.

On the host, separate launches of stock, marker and stock with `--version` returned 2.1.347.
Only the middle process printed the preload marker.
The test used an empty home and denied socket creation.

## EROFS external block store

Run `nix shell nixpkgs#erofs-utils --command nu tools/debug/check-aot-sharing.nu --erofs`.
The test used erofs-utils 1.9.4 with 4 KiB chunks and no compression.
The input copies stay in the staging directory for inspection.

| Artifact | Bytes | SHA-256 |
| --- | ---: | --- |
| index.erofs | 1,232,896 | `64b2468d0301094ab6255cff285af4919f3d436d3c3ff9a80cdf02182192dec1` |
| data.blob | 312,725,504 | `5af7829d90d5b43af1d0e045c2a0db929743873eec4f75d1babe7ebdd2a8d41e` |

The two artifacts together occupy 313,958,400 bytes by file length.
The data file holds chunks of both executables, including runtime and application bytes.
The index maps each file to its chunks.
The same logical offsets mapped to the same external device offsets for 76,311 pages in the two extent dumps.
This count excludes holes and entries without a device-1 mapping.

An isolated QEMU TCG Linux 6.18.67 guest used two read-only loop devices and the kernel EROFS driver.
There was no network adapter or FUSE server.
Mounting only the index succeeded but reading the first page returned an I/O error.
Mounting with the blob as the second device and checking both complete hashes succeeded.
A successful mount alone is insufficient evidence.

Both paths passed `--version` and a `--bare` synthetic turn against the loopback Messages receiver.
The receiver saw the test prompt twice and each process returned `SPLIT_STUB_OK`.
Only the marker path emitted `__FLASH_347_PRELOAD_OK__`.
The marker build also rendered its 110 × 32 interactive prompt and exited with status zero on `/exit`.
Both digests matched again after execution.
The tool reproduced the guest's two input files byte for byte.
