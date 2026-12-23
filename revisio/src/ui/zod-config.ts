import { z } from "zod";

// Zod probes `new Function`, which the CSP reports as a console error. Import
// this before any schema is built.
z.config({ jitless: true });
