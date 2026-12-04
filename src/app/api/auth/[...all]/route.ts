import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "@/lib/portal/auth";

export const { GET, POST } = toNextJsHandler(auth);
