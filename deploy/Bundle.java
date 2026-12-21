import java.io.*;
import java.nio.file.*;
import java.util.zip.*;

final class Bundle {
    // Only install in a new or previously managed directory. Config and user data
    // are never packaged. A failed install can be retried on the next launch.
    static void install(Path directory) throws IOException {
        try (var payload = Bundle.class.getResourceAsStream("/runtime.zip")) {
            if (payload == null) return; // Local development with external runtime
            var root = directory.toAbsolutePath().normalize();
            if (Files.isSymbolicLink(root)) throw new IOException("Use a real directory for nexus");
            Files.createDirectories(root);
            var marker = root.resolve(".nexus-release");
            String release;
            try (var id = Bundle.class.getResourceAsStream("/release.txt")) {
                if (id == null) throw new IOException("Missing bundle version");
                release = new String(id.readAllBytes()).trim();
            }
            if (Files.isRegularFile(marker, LinkOption.NOFOLLOW_LINKS)) {
                if (Files.readString(marker).equals(release) && Files.isRegularFile(root.resolve("node"))
                    && Files.isRegularFile(root.resolve("Lavalink.jar")) && Files.isRegularFile(root.resolve("index.js"))) return;
            } else {
                try (var paths = Files.list(root)) {
                    if (paths.anyMatch(p -> !java.util.Set.of("config.yml", "config.example.yml").contains(p.getFileName().toString())))
                        throw new IOException("Unmanaged nexus folder. Back it up and move it before installing.");
                }
                Files.createFile(marker);
            }
            System.out.println("[Nexus] Installing runtime " + release.substring(0,12));
            try (var zip = new ZipInputStream(new BufferedInputStream(payload))) {
                for (ZipEntry entry; (entry = zip.getNextEntry()) != null;) {
                    var path = root.resolve(entry.getName()).normalize();
                    if (!path.startsWith(root) || path.equals(root) || path.equals(marker)
                        || path.equals(root.resolve("config.yml")) || path.startsWith(root.resolve("data"))
                        || path.toString().endsWith(".db")) throw new IOException("Invalid bundle entry");
                    for (var dir = path; !dir.equals(root); dir = dir.getParent())
                        if (Files.isSymbolicLink(dir)) throw new IOException("Symlink in runtime path");
                    if (entry.isDirectory()) { Files.createDirectories(path); continue; }
                    Files.createDirectories(path.getParent());
                    var tmp = Files.createTempFile(path.getParent(), ".nexus-", ".part");
                    try {
                        Files.copy(zip, tmp, StandardCopyOption.REPLACE_EXISTING);
                        Files.move(tmp, path, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
                    } finally { Files.deleteIfExists(tmp); }
                }
            }
            Files.writeString(marker, release);
        }
    }
}
