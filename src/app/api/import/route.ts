import { fail, httpUrl } from "@/lib/http";
import { importPost } from "@/lib/posts";
import { owner } from "@/lib/session";

export const maxDuration = 60;

/** Step 2 of import: read one post and gate it at the chosen price per read. */
export async function POST(req: Request) {
  try {
    const { userId, profile } = await owner(req);
    const body = await req.json();
    const url = httpUrl(body.url, "The post link");
    return Response.json(await importPost(userId, url, Number(body.price_cents), profile.payout_wallet));
  } catch (e) {
    return fail(e);
  }
}
