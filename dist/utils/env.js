"use strict";
/**
 * Environment & Compatibility Layer
 * Abstracts Node.js vs Browser differences.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.Env = void 0;
/* eslint-disable @typescript-eslint/no-require-imports */
// Native ESM has no require, even in Node. Keep builtins conditional so the
// same source remains loadable in browsers without Node imports or async setup.
const isNode = typeof process !== "undefined" && !!process.versions?.node;
function loadNodeBuiltin(name) {
    if (!isNode)
        return null;
    if (typeof require !== "undefined")
        return require(name);
    // Available in Node 20.16.0 / 22.3.0 and later releases that expose this API.
    const getBuiltin = process.getBuiltinModule;
    return typeof getBuiltin === "function" ? getBuiltin.call(process, name) : null;
}
const crypto = loadNodeBuiltin("crypto");
const zlib = loadNodeBuiltin("zlib");
exports.Env = {
    isNode,
    randomBytes(length) {
        if (isNode && crypto) {
            return new Uint8Array(crypto.randomBytes(length));
        }
        const webCrypto = typeof window !== "undefined" && window.crypto
            ? window.crypto
            : typeof globalThis !== "undefined" ? globalThis.crypto : undefined;
        if (webCrypto)
            return webCrypto.getRandomValues(new Uint8Array(length));
        throw new Error("TPS: randomBytes not available in this environment");
    },
    deflate(data) {
        if (isNode && zlib) {
            return new Uint8Array(zlib.deflateRawSync(data));
        }
        throw new Error("TPS: deflate not available in this environment");
    },
    inflate(data) {
        if (isNode && zlib) {
            return new Uint8Array(zlib.inflateRawSync(data));
        }
        throw new Error("TPS: inflate not available in this environment");
    },
    signEd25519(data, privateKey) {
        if (isNode && crypto) {
            let key;
            if (typeof privateKey === "string") {
                if (privateKey.includes("PRIVATE KEY")) {
                    key = privateKey;
                }
                else {
                    key = crypto.createPrivateKey({
                        key: Buffer.from(privateKey, "hex"),
                        format: "der",
                        type: "pkcs8",
                    });
                }
            }
            else if (typeof privateKey === "object" &&
                privateKey !== null &&
                "asymmetricKeyType" in privateKey) {
                key = privateKey;
            }
            else {
                key = crypto.createPrivateKey({
                    key: Buffer.from(privateKey),
                    format: "der",
                    type: "pkcs8",
                });
            }
            return new Uint8Array(crypto.sign(null, data, key));
        }
        throw new Error("TPS: signEd25519 not available in this environment");
    },
    verifyEd25519(data, signature, publicKey) {
        if (isNode && crypto) {
            return crypto.verify(null, data, publicKey, signature);
        }
        throw new Error("TPS: verifyEd25519 not available in this environment");
    },
};
//# sourceMappingURL=env.js.map