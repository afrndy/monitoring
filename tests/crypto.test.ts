import { describe, it, expect } from "vitest";
import { CryptoService } from "../server/services/CryptoService";

describe("CryptoService Unit Tests", () => {
  it("should encrypt and decrypt plaintext accurately", () => {
    const original = "SuperSecretPassword123!@#";
    const encrypted = CryptoService.encrypt(original);

    expect(encrypted).toBeDefined();
    expect(encrypted).not.toBe(original);
    expect(encrypted.startsWith("enc:v1:")).toBe(true);

    const decrypted = CryptoService.decrypt(encrypted);
    expect(decrypted).toBe(original);
  });

  it("should not double-encrypt already encrypted text", () => {
    const original = "SecretKey";
    const encrypted = CryptoService.encrypt(original);
    const doubleEncrypted = CryptoService.encrypt(encrypted);

    expect(doubleEncrypted).toBe(encrypted);
  });

  it("should return raw text if decrypting unencrypted string", () => {
    const raw = "not_an_encrypted_string";
    const result = CryptoService.decrypt(raw);
    expect(result).toBe(raw);
  });
});
