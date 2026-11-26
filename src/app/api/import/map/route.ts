import { mapSite } from "@/lib/firecrawl";
import { fail, httpUrl } from "@/lib/http";
import { owner } from "@/lib/session";

export const maxDuration = 60;

/** Step 1 of import: list the posts Firecrawl finds on the writer's site. */
export async function POST(req: Request) {
  try {
    await owner(req);
    const url = httpUrl((await req.json()).url, "Your site");
    return Response.json({ posts: await mapSite(url) });
  } catch (e) {
    return fail(e);
  }
}
