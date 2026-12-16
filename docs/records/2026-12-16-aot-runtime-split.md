# Claude Code 2.1.347 Linux runtime separation

## Independent execution versus shared storage

The stock Linux x64 runtime still expects an embedded application when separated from its Bun payload.
The tested command-line paths did not load a separate AOT file.
Btrfs range reflinks reproduced the original executable with shared storage.
The kernel and runtime still saw one complete ELF file.

Use the stock Linux hash from the [runtime probes](2026-12-16-aot-runtime-probes.md#artifact-and-observation-limits).
The file offsets below apply only to that input.
No executable, app image or upstream source is part of this record.

| File range | Bytes | Contents |
| --- | ---: | --- |
| 0 to 85,745,664 exclusive | 85,745,664 | ELF headers and runtime, including metadata for the embedded program |
| 85,745,664 to 312,967,168 exclusive | 227,221,504 | Page-aligned Bun mapping, including the size word and padding |
| 312,967,168 to EOF | 58,112 | Trailing ELF metadata |

## Launch controls

- Stock `--version` printed the Claude Code version even with `BUN_BE_BUN=1`.
  A file-descriptor trace showed the runtime reopening `/proc/self/exe` and mapping executable pages from offset `0x89d2000`.
- External Bun 1.4.5 (`a7733435c`) treated the Bun payload and its suffix starting at `BUNAOT01`
  as source under `bun run`. Both failed to parse.
  The application entry record was `/$bunfs/root/cli` with zero JS source bytes.
- The unmodified prefix reported a truncated embedded program when given the external mapping as an argument.
  Its program headers still described file ranges past EOF.
- A second prefix copy omitted the four program mappings for the removed range and the trailing section table references.
  It reported a damaged embedded program for `--version`, a standalone JS witness and the external mapping.
  With a clean home and socket creation denied, `strace -f -e trace=%file,socket`
  showed each input path only in the initial argument vector.
  Neither file was opened. This does not establish whether a different loader could interpret the image.
- Reassembling the three ranges at their original offsets with Btrfs reflinks passed `cmp` against the staged input.
  The result printed `2.1.347 (Claude Code)`.
  `btrfs filesystem du --raw` reported zero exclusive data bytes for the reconstructed file at measurement time.
  Writes can break sharing. This test says nothing about cross-version reuse or other filesystems.

The investigation does not establish a standalone Bun CLI, an interchangeable AOT runtime or a Darwin loader.
A separate loader would need to account for both initial ELF mappings and the runtime's later reads from its own executable.
