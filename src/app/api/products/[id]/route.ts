import { fail } from "@/lib/http";
import { editPost, postDetail } from "@/lib/posts";
import { owner } from "@/lib/session";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: Request, { params }: Ctx) {
  try {
    const { userId } = await owner(req);
    return Response.json(await postDetail(userId, (await params).id));
  } catch (e) {
    return fail(e);
  }
}

export async function PATCH(req: Request, { params }: Ctx) {
  try {
    const { userId } = await owner(req);
    const { id } = await params;
    await editPost(userId, id, await req.json());
    return Response.json(await postDetail(userId, id));
  } catch (e) {
    return fail(e);
  }
}
