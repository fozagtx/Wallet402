import { fail } from "@/lib/http";
import { productDetail, setListed } from "@/lib/products";
import { owner } from "@/lib/session";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { userId, profile } = await owner(req);
    const { id } = await params;
    await setListed(userId, id, (await req.json()).listed !== false, profile.payout_wallet);
    return Response.json(await productDetail(userId, id));
  } catch (e) {
    return fail(e);
  }
}
