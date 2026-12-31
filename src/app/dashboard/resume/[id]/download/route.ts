import { z } from "zod";
import { requireUser } from "@/lib/auth/session";
import { resumeToDocx } from "@/services/resume/export-docx";
import { resumeToPdf } from "@/services/resume/export-pdf";
import { getVersion } from "@/services/resume/queries";
import { DOCX, PDF } from "@/services/resume/read-file";

const formatSchema = z.enum(["pdf", "docx"]);
const slug = (text: string) => text.normalize("NFKD").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);

export async function GET(request: Request, { params }: RouteContext<"/dashboard/resume/[id]/download">) {
  await requireUser();
  const format = formatSchema.safeParse(new URL(request.url).searchParams.get("format"));
  const version = format.success ? await getVersion((await params).id) : null;
  if (!format.success || !version) return new Response("Not found", { status: 404 });
  const { content, template, label } = version;
  const file = format.data === "pdf" ? await resumeToPdf(content, template) : await resumeToDocx(content, template);
  const name = [slug(content.contact.name), "Resume", slug(label ?? "")].filter(Boolean).join("-");
  return new Response(new Uint8Array(file), {
    headers: {
      "Content-Type": format.data === "pdf" ? PDF : DOCX,
      "Content-Disposition": `attachment; filename="${name}.${format.data}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
