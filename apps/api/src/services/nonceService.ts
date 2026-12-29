import crypto from "crypto";

import { redisConnection } from "../lib/redis";

const NONCE_TTL_SECONDS = 5 * 60;

const keyFor = (nonce: string): string => `auth:nonce:${nonce}`;

class NonceService {
  async createNonce(): Promise<string> {
    const nonce = crypto.randomBytes(32).toString("hex");
    await redisConnection.set(keyFor(nonce), "1", "EX", NONCE_TTL_SECONDS);
    return nonce;
  }

  /** Returns true once per nonce: deleting the key is atomic. */
  async consumeNonce(nonce: string): Promise<boolean> {
    const deletedCount = await redisConnection.del(keyFor(nonce));
    return deletedCount === 1;
  }
}

export default new NonceService();
