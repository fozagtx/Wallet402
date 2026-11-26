import { fail } from "@/lib/http";
import { postDetail, setGate } from "@/lib/posts";
import { owner } from "@/lib/session";

/** Turn the paywall on (listed) or off for one post. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { userId, profile } = await owner(req);
    const { id } = await params;
    await setGate(userId, id, (await req.json()).listed !== false, profile.payout_wallet);
    return Response.json(await postDetail(userId, id));
  } catch (e) {
    return fail(e);
  }
}
