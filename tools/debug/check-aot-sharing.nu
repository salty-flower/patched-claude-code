#!/usr/bin/env nu
# Storage experiment for two fixed Linux x64 fixtures. Never mounts or executes them.

def check-digest [path: path, expected: string] {
    let actual = (open --raw $path | hash sha256)
    if $actual != $expected { error make {msg: $"Unexpected SHA-256 for ($path)"} }
}

def share-ranges [] {
    # Only the matching pages of this exact pair. FIDEDUPERANGE compares the bytes again.
    let ranges = [
        [start end];
        [4096 85745664]
        [85749760 85762048]
        [85766144 312950784]
    ]
    ^sync stock/claude marker/claude
    for row in $ranges {
        let start = $row.start
        let size = $row.end - $start
        let command = $"dedupe stock/claude ($start) ($start) ($size)"
        let result = (do { ^xfs_io -c $command marker/claude } | complete)
        # xfs_io can return zero even when the kernel refused to share a range.
        if $result.exit_code != 0 or $result.stderr != "" or not ($result.stdout | str starts-with $"deduped ($size)/($size) bytes at offset ($start)") {
            error make {msg: $"Range ($start) failed. ($result.stderr) ($result.stdout)"}
        }
    }
    ^sync stock/claude marker/claude
    let report = (^btrfs filesystem du --raw stock/claude marker/claude)
    print $report
    let rows = ($report | lines | parse -r '^\s*\d+\s+(?<exclusive>\d+)\s+(?<shared>\d+)\s+marker/claude$')
    let expected = ($ranges | each {|row| $row.end - $row.start } | math sum)
    if ($rows | length) != 1 or ($rows.0.shared | into int) != $expected {
        error make {msg: "Unexpected Btrfs sharing result"}
    }
}

# With --erofs, build an index and external block store instead of using Btrfs.
def main [--erofs] {
    let staging = ($env.FILE_PWD | path join .. .. staging | path expand)
    let fixtures = [
        {name: stock, source: "2.1.347/platform-merge/linux-x64/claude", digest: "4e4eea994ca6eb684ac161b897e1871aa286d900b57cd7a0a813c96cdc394fb9"}
        {name: marker, source: "flash-347/claude.probe", digest: "7fc1ea86a96f6e69cfe360e0b2901fc3e27d6e75239021bf7c49b9ca5b0fdcf1"}
    ]
    for f in $fixtures { check-digest ($staging | path join $f.source) $f.digest }
    let work = (mktemp -d -p $staging "aot-sharing.XXXXXXXX")
    print $"Local outputs in ($work)"
    cd $work
    let copy_mode = if $erofs { "--reflink=auto" } else { "--reflink=never" }
    for f in $fixtures {
        let dir = ("inputs" | path join $f.name)
        mkdir $dir
        let path = ($dir | path join claude)
        ^cp $copy_mode ($staging | path join $f.source) $path
        check-digest $path $f.digest
        let permissions = if $erofs { "0555" } else { "0600" }
        ^chmod $permissions $path
    }
    if $erofs {
        ^mkfs.erofs -T0 -Ue9595d4a-f57e-46c8-8f10-02ae56130424 --all-root --chunksize=4096 --blobdev=data.blob index.erofs inputs
        ^fsck.erofs --device=data.blob --extract index.erofs
        for f in $fixtures {
            let path = $"--path=/($f.name)/claude"
            let actual = (^dump.erofs --device=data.blob $path --cat index.erofs | hash sha256)
            if $actual != $f.digest { error make {msg: $"EROFS mismatch for ($f.name)"} }
        }
        ^wc -c index.erofs data.blob
    } else {
        cd inputs
        with-env {LC_ALL: "C"} { share-ranges }
        for f in $fixtures {
            let path = ($f.name | path join claude)
            check-digest $path $f.digest
            ^chmod 0555 $path
        }
    }
    print "Both executable digests match."
}
