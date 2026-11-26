import { parseProductBrief } from "@/lib/agent/tasks";
import { fail, Invalid } from "@/lib/http";
import { createProduct } from "@/lib/products";
import { owner } from "@/lib/session";

export async function POST(req: Request) {
  try {
    const { userId } = await owner(req);
    const text = String((await req.json()).transcript ?? "").trim();
    if (text.length < 4) throw new Invalid("I didn't catch that. Say which skill to turn into a product.", "unclear");
    const brief = await parseProductBrief(text.slice(0, 4000));
    if (!brief.understood || !brief.skill) throw new Invalid("Say which skill to package, for example: turn my landing page design into a checklist.", "unclear");
    return Response.json({ product: await createProduct(userId, text, brief), brief });
  } catch (e) {
    return fail(e);
  }
}
