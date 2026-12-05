import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const packagePath = fileURLToPath(new URL("../node_modules/@projectyoked/expo-media-engine/package.json", import.meta.url));
try {
  const pkg = JSON.parse(await readFile(packagePath, "utf8"));
  if (pkg.peerDependencies?.["expo-modules-core"]) {
    delete pkg.peerDependencies["expo-modules-core"];
    await writeFile(packagePath, JSON.stringify(pkg, null, 2) + "\n");
    process.stdout.write("Patched media-engine peer metadata: Expo SDK supplies expo-modules-core.\n");
  }
} catch (error) {
  if (error?.code !== "ENOENT") throw error;
}
