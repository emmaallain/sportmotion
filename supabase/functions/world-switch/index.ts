// See ../_shared/worlds.ts
import { handleWorldSwitch } from '../_shared/worlds.ts';

Deno.serve((req) => handleWorldSwitch(req));
