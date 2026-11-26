import { fail, httpUrl } from "@/lib/http";
import { addSource } from "@/lib/products";
import { owner } from "@/lib/session";

export const maxDuration = 60;

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { userId } = await owner(req);
    const url = httpUrl((await req.json()).url, "The past work link");
    return Response.json(await addSource(userId, (await params).id, url));
  } catch (e) {
    return fail(e);
  }
}
