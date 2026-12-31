import type { BoardKind, JobSourceAdapter } from "../types";
import { ashby } from "./ashby";
import { greenhouse } from "./greenhouse";
import { lever } from "./lever";

/** To support another platform: write an adapter, add it here and to BOARD_KINDS. */
export const ADAPTERS: Record<BoardKind, JobSourceAdapter> = { greenhouse, lever, ashby };
