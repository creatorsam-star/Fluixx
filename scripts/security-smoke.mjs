import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../src/", import.meta.url));
const forbidden = [
  { label: "Supabase service-role/secret key", pattern: /(?:service_role|sb_secret_[A-Za-z0-9_-]{12,})/i },
  { label: "LiveKit API secret literal", pattern: /LIVEKIT_API_SECRET\s*[:=]\s*["'][^"']{8,}["']/i },
  { label: "private key material", pattern: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/ },
];

async function walk(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await walk(path));
    else if (/\.(?:ts|tsx|js|jsx)$/.test(entry.name)) files.push(path);
  }
  return files;
}

const files = await walk(root);
const findings = [];
for (const file of files) {
  const source = await readFile(file, "utf8");
  for (const rule of forbidden) {
    if (rule.pattern.test(source)) findings.push({ file, rule: rule.label });
  }
}
if (findings.length) {
  for (const finding of findings) console.error(`[SECURITY] ${finding.rule} found in ${finding.file}`);
  process.exitCode = 1;
} else {
  console.log(`Security smoke check passed for ${files.length} client source files.`);
}
