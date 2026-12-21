#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
cache=${CACHE_DIR:-"$PWD/dist/cache"}
mkdir -p "$cache" dist
project="$PWD"
stage=$(mktemp -d "$PWD/dist/build.XXXXXX")
trap 'rm -rf "$stage"' EXIT
mkdir -p "$stage/classes" "$stage/nexus/plugins"
fetch() {
  if [ ! -s "$cache/$1" ]; then curl -fsSL --retry 3 "$2" -o "$cache/$1.tmp"; mv "$cache/$1.tmp" "$cache/$1"; fi
  printf '%s  %s\n' "$3" "$cache/$1" | shasum -a 256 -c -
}
fetch Lavalink.jar https://github.com/lavalink-devs/Lavalink/releases/download/4.3.0/Lavalink.jar bb1f0deb2439fa61d13fd7ac2eaf30ce4efa1f4d8cc622d5cacebdae019219ca
fetch youtube.jar https://github.com/lavalink-devs/youtube-source/releases/download/1.18.2/youtube-plugin-1.18.2.jar dd4b3bce50dbc7582c80776bad47bad87bef1dc683c69d66ab4a084aa3006238
fetch sqlite.tgz https://github.com/TryGhost/node-sqlite3/releases/download/v5.1.7/sqlite3-v5.1.7-napi-v6-linux-x64.tar.gz 6d1f7a95e5aca90db1fd6a2839380a021d5ee23d46f2d7c520ded094da813fed
node=node-v24.24.0-linux-x64
fetch "$node.tar.xz" "https://nodejs.org/dist/v24.24.0/$node.tar.xz" e18f625c59096773a08eabc889e41a9b44a265478ca3ad36441b66f8216dde17
javac --release 21 -d "$stage/classes" deploy/Launcher.java deploy/Bundle.java
jar --create --file "$stage/server.jar" --main-class Launcher -C "$stage/classes" .
cp "$cache/Lavalink.jar" "$stage"/nexus/
cp "$cache/youtube.jar" "$stage"/nexus/plugins/
cp deploy/application.example.yml "$stage"/nexus/application.yml
tar -xJf "$cache/$node.tar.xz" -C "$stage"/nexus --strip-components=2 "$node/bin/node"
cp package*.json config.example.yml index.js config.js emojis.json badwords.txt "$stage"/nexus/
for dir in commands helpers music database events prefixCommands; do
  find "$dir" -name '*.js' -type f | tar -cf - -T - | tar -xf - -C "$stage"/nexus
done
cd "$stage"/nexus
npm ci --omit=dev --ignore-scripts --os=linux --cpu=x64 --libc=glibc --no-audit --no-fund
tar -xzf "$cache/sqlite.tgz" -C node_modules/sqlite3
COPYFILE_DISABLE=1 zip -qr -1 ../runtime.zip . -x 'config.yml' '*.db*' 'logs/*' '*.log' '*/.DS_Store'
cd ..
shasum -a 256 runtime.zip | cut -d' ' -f1 >release.txt
jar --update --file server.jar --no-compress runtime.zip release.txt
COPYFILE_DISABLE=1 zip -q -0 Nexus-server.zip server.jar nexus/config.example.yml
mv server.jar "$project/dist/server.jar"
mv Nexus-server.zip "$project/dist/Nexus-server.zip"
