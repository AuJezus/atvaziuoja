import { customAlphabet } from "nanoid";

const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const nanoid = customAlphabet(alphabet, 8);

export function createPublicCode() {
  return `ATV-${nanoid()}`;
}

export function createRequestId() {
  return customAlphabet("0123456789abcdefghijklmnopqrstuvwxyz", 16)();
}
