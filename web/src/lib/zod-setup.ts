import { config } from "zod";

// Zod is faster when it may write code while it runs, but the security policy of this website forbids that.
config({ jitless: true });
