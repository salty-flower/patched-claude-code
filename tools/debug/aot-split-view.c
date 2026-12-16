// Linux x64 Claude Code 2.1.347 storage experiment. Only expose /claude.
// Keep the backing files immutable and verify their hashes before mounting.
#define FUSE_USE_VERSION 31
#include <errno.h>
#include <fcntl.h>
#include <fuse.h>
#include <stdio.h>
#include <string.h>
#include <unistd.h>

struct part {
    const char *name;
    off_t size;
    int fd;
    int observed;
};

static struct part parts[] = {
    {"runtime.elf", 85745664, -1, 0},
    {"image.bin", 227221504, -1, 0},
    {"metadata.bin", 58112, -1, 0},
};
#define COUNT (sizeof(parts) / sizeof(parts[0]))
static off_t total;

static int attributes(const char *path, struct stat *st, struct fuse_file_info *fi) {
    (void)fi;
    memset(st, 0, sizeof(*st));
    if (strcmp(path, "/") == 0) {
        st->st_mode = S_IFDIR | 0555;
        st->st_nlink = 2;
    } else if (strcmp(path, "/claude") == 0) {
        st->st_mode = S_IFREG | 0555;
        st->st_nlink = 1;
        st->st_size = total;
    } else {
        return -ENOENT;
    }
    return 0;
}

static int list(const char *path, void *buf, fuse_fill_dir_t fill, off_t off,
                struct fuse_file_info *fi, enum fuse_readdir_flags flags) {
    (void)off;
    (void)fi;
    (void)flags;
    if (strcmp(path, "/") != 0) return -ENOENT;
    fill(buf, ".", NULL, 0, 0);
    fill(buf, "..", NULL, 0, 0);
    fill(buf, "claude", NULL, 0, 0);
    return 0;
}

static int read_parts(const char *path, char *buf, size_t length, off_t pos,
                      struct fuse_file_info *fi) {
    (void)fi;
    if (strcmp(path, "/claude") != 0) return -ENOENT;
    if (pos < 0) return -EINVAL;
    size_t done = 0;
    for (size_t i = 0; i < COUNT && done < length; i++) {
        struct part *part = &parts[i];
        while (pos < part->size && done < length) {
            size_t n = part->size - pos;
            if (n > length - done) n = length - done;
            ssize_t got = pread(part->fd, buf + done, n, pos);
            if (got < 0 && errno == EINTR) continue;
            if (got <= 0) return -EIO;
            if (!part->observed) {
                fprintf(stderr, "READ %s offset=%ld bytes=%zd\n", part->name, (long)pos, got);
                part->observed = 1;
            }
            pos += got;
            done += got;
        }
        pos -= part->size;
    }
    return (int)done;
}

static const struct fuse_operations ops = {
    .getattr = attributes,
    .readdir = list,
    .read = read_parts,
};

int main(int argc, char **argv) {
    if (argc != 3) {
        fprintf(stderr, "Usage: %s PARTS_DIRECTORY MOUNTPOINT\n", argv[0]);
        return 2;
    }
    int dir = open(argv[1], O_RDONLY | O_DIRECTORY | O_CLOEXEC);
    if (dir < 0) {
        perror(argv[1]);
        return 2;
    }
    for (size_t i = 0; i < COUNT; i++) {
        struct part *part = &parts[i];
        part->fd = openat(dir, part->name, O_RDONLY | O_CLOEXEC | O_NOFOLLOW | O_NONBLOCK);
        struct stat st;
        if (part->fd < 0 || fstat(part->fd, &st) || !S_ISREG(st.st_mode) || st.st_size != part->size) {
            fprintf(stderr, "Missing, invalid or wrong size: %s\n", part->name);
            return 2;
        }
        total += part->size;
    }
    close(dir);
    char *args[] = {argv[0], "-f", "-s", "-o", "ro,nodev,nosuid", argv[2], NULL};
    return fuse_main(6, args, &ops, NULL);
}
