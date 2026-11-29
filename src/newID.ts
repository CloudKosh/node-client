import { randomBytes } from "crypto";

export const newID = () => randomBytes(8).readBigUInt64BE().toString(36);