import "server-only";

import bcrypt from "bcryptjs";

/** bcrypt hash for auth.users. GoTrue hashes its own Admin API calls. */
export function hashPassword(password: string) {
  return bcrypt.hashSync(password, 10);
}
