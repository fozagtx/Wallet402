import { fail } from "@/lib/http";
import { build, productDetail } from "@/lib/products";
import { owner } from "@/lib/session";

export const maxDuration = 120;

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { userId } = await owner(req);
    const { id } = await params;
    await build(userId, id);
    return Response.json(await productDetail(userId, id));
  } catch (e) {
    return fail(e);
  }
}
