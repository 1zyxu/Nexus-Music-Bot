import java.io.*;
import java.net.*;
import java.nio.file.*;
import java.util.UUID;
import java.util.concurrent.TimeUnit;

public class Launcher {
    private static volatile Process audio, bot;
    private static final File root = new File("nexus");
    private static final String key = UUID.randomUUID().toString();
    private static volatile boolean stopping;

    static synchronized Process start(String... command) throws IOException {
        if (stopping) throw new IOException("Stopping");
        var builder = new ProcessBuilder(command).directory(root)
            .redirectOutput(ProcessBuilder.Redirect.INHERIT).redirectError(ProcessBuilder.Redirect.INHERIT);
        builder.environment().put("NEXUS_AUDIO_KEY", key);
        var child = builder.start();
        if (command[0].equals("./node")) bot = child;
        else audio = child;
        return child;
    }

    static void stop(Process p) throws InterruptedException {
        if (p == null || !p.isAlive()) return;
        p.destroy();
        if (!p.waitFor(6, TimeUnit.SECONDS)) p.destroyForcibly().waitFor();
    }

    static boolean ready() {
        try {
            var c = (HttpURLConnection) URI.create("http://127.0.0.1:2333/v4/info").toURL().openConnection();
            c.setConnectTimeout(800);
            c.setReadTimeout(1200);
            c.setRequestProperty("Authorization", key);
            try { return c.getResponseCode() == 200; }
            finally { c.disconnect(); }
        } catch (IOException e) { return false; }
    }

    public static void main(String[] args) throws Exception {
        Bundle.install(root.toPath());
        if (args.length == 1 && args[0].equals("--extract-only")) return;
        if (!new File(root, "config.yml").isFile()) {
            System.err.println("[Nexus] Copy nexus/config.example.yml to nexus/config.yml and fill in Discord settings.");
            System.exit(2);
        }
        var node = new File(root, "node");
        if (!node.canExecute() && !node.setExecutable(true, true)) throw new IOException("Cannot execute nexus/node");
        Runtime.getRuntime().addShutdownHook(new Thread(() -> {
            synchronized (Launcher.class) { stopping = true; }
            try { stop(bot); stop(audio); } catch (InterruptedException ignored) {}
        }));
        var input = new Thread(() -> {
            var lines = new BufferedReader(new InputStreamReader(System.in));
            try {
                for (String line; (line = lines.readLine()) != null;)
                    if (line.trim().equalsIgnoreCase("stop")) System.exit(0);
            } catch (IOException ignored) {}
        });
        input.setDaemon(true);
        input.start();
        if (start("./node", "-e", "require('./config'); require('sqlite3'); require('discord.js')").waitFor() != 0)
            throw new IOException("Check nexus/config.yml and Node dependencies");
        int failures = 0;
        while (!stopping) {
            long since = System.nanoTime();
            start(System.getProperty("java.home") + "/bin/java", "-Xms128m", "-Xmx2048m", "-jar", "Lavalink.jar");
            long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(100);
            while (audio.isAlive() && System.nanoTime() < deadline && !ready()) Thread.sleep(750);
            if (audio.isAlive() && ready()) {
                System.out.println("[Nexus] Audio ready. Starting Discord client.");
                start("./node", "index.js");
                while (audio.isAlive() && bot.isAlive()) Thread.sleep(1000);
            }
            stop(bot);
            stop(audio);
            if (System.nanoTime() - since > TimeUnit.MINUTES.toNanos(5)) failures = 0;
            if (++failures >= 4) throw new IOException("Repeated startup failure. Check the console.");
            Thread.sleep(3000L * failures);
        }
    }
}
