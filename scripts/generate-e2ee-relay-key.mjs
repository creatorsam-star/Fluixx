import { generateKeyPairSync } from "node:crypto";
import { writeFileSync } from "node:fs";

const kid = "fluixx-e2ee-sandbox-2026-01";
const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "prime256v1" });
const privateJwk = { ...privateKey.export({ format: "jwk" }), kid, alg: "ES256", use: "sig" };
const publicJwk = { ...publicKey.export({ format: "jwk" }), kid, alg: "ES256", use: "sig" };
writeFileSync("e2ee-relay-private.jwk.json", JSON.stringify(privateJwk), { flag: "wx", mode: 0o600 });
console.log("Private JWK written to e2ee-relay-private.jwk.json (DO NOT COMMIT OR SHARE).");
console.log("Paste this public JWK into the OpenE2EE Relay Console:");
console.log(JSON.stringify(publicJwk, null, 2));
console.log("Set E2EE_RELAY_KID to:", kid);
