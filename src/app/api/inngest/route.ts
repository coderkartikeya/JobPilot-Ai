import { serve } from "inngest/next";
import { inngest } from "@/inngest/client";
import { functions } from "@/inngest/functions";

// Large boards take a while to download and save.
export const maxDuration = 300;

export const { GET, POST, PUT } = serve({ client: inngest, functions });
