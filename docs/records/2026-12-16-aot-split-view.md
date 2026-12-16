# Claude Code 2.1.347 on a read-only split filesystem

## Separate storage and native execution

Stock Linux x64 Claude Code ran with its runtime prefix, AOT mapping and ELF metadata stored as three separate files.
The [FUSE prototype](../../tools/debug/aot-split-view.c) serves reads on a single virtual executable.
Linux and Bun both see the original ELF layout, including when Bun reopens `/proc/self/exe`.
The server never writes an assembled executable.
The kernel may cache file pages.

This preserves the original runtime, machine code, image identity and stamp.
Bun still sees an embedded application.
The experiment establishes neither a replaceable runtime nor the ability to load a differently built AOT image.
Even the prefix includes application-specific program headers.
The [external Bun comparison](2026-12-16-bun-external-aot.md) and
[reflink experiment](2026-12-16-aot-runtime-split.md) address separate questions.

## Controls and observations

The unmodified CLI rejected `--aot-graph-fd=3` with the original mapping open on descriptor 3.
The separated runtime without the application mappings reported a damaged embedded program.
Neither trace showed an image mapping from that descriptor.
The ordinary stock launch trace showed executable mappings from the executable itself.

The host lacked `/dev/fuse` and KVM.
The positive control ran under QEMU TCG with Linux 6.18.67, libfuse 3.18.2, two virtual CPUs,
2 GiB RAM, no network adapter and loopback enabled.
The initramfs contained the three separate inputs and test utilities.
It contained no preassembled Claude Code executable.

| Check | Observed result |
| --- | --- |
| Withhold image.bin | The server exited 2 before mounting. |
| Cold launch | First-read logs named all three parts before the version output and before the hash pass. |
| Version | `2.1.347 (Claude Code)`, exit 0. |
| Local turn | A loopback receiver saw the synthetic prompt at `/v1/messages?beta=true`. The client printed `SPLIT_STUB_OK` and exited 0. |
| Interactive startup | A 110 × 32 PTY with `--bare` displayed the version, model, working directory, effort, input and mode footer. Typing `/exit` returned 0. |
| File identity | The virtual file's SHA-256 matched the staged release. |
| Read callback | An independent host comparison with 131,071-byte reads matched every byte, including both boundaries. EOF and invalid path and offset controls passed. |

The local turn used a dummy API key, a synthetic streaming response and `--bare --tools "" -p local-test`.
No authenticated service, Darwin execution, arbitrary image swap or privacy enforcement was tested.

## Reproduction on a FUSE-capable Linux x64 host

Use GNU coreutils, GCC, pkg-config, libfuse3 development files and a user-accessible FUSE device.
The commands below use a fresh private directory under the checkout and the exact stock input.
The server checks part sizes and file types only.
Verify the source and virtual file hashes and keep the backing files immutable for the lifetime of the mount.

```sh
set -eu
source_file=staging/2.1.347/platform-merge/linux-x64/claude
digest=4e4eea994ca6eb684ac161b897e1871aa286d900b57cd7a0a813c96cdc394fb9
printf '%s  %s\n' "$digest" "$source_file" | sha256sum -c -
work=$(mktemp -d staging/split-view.XXXXXXXX)
mkdir "$work/view"
pkg-config --cflags --libs fuse3 > "$work/fuse.args"
cc -O2 -Wall -Wextra -Werror tools/debug/aot-split-view.c @"$work/fuse.args" -o "$work/viewfs"
dd if="$source_file" of="$work/runtime.elf" bs=1M iflag=count_bytes count=85745664 status=none
dd if="$source_file" of="$work/image.bin" bs=1M iflag=skip_bytes,count_bytes skip=85745664 count=227221504 status=none
dd if="$source_file" of="$work/metadata.bin" bs=1M iflag=skip_bytes skip=312967168 status=none
chmod 400 "$work/runtime.elf" "$work/image.bin" "$work/metadata.bin"
"$work/viewfs" "$work" "$work/view" &
pid=$!
trap 'fusermount3 -u "$work/view" 2>/dev/null || true' EXIT
for _ in $(seq 1 50); do
  test -x "$work/view/claude" && break
  kill -0 "$pid"
  sleep 0.1
done
printf '%s  %s\n' "$digest" "$work/view/claude" | sha256sum -c -
"$work/view/claude" --version
fusermount3 -u "$work/view"
trap - EXIT
wait "$pid"
```

The hash-first reproduction warms the file cache.
The VM run instead used trusted copies of the verified parts and hashed after the launch probes to observe cold reads.
The view requires a running filesystem server and retains a full logical executable.
For ordinary local use the byte-identical original remains simpler.
