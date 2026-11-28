import { redirect } from "next/navigation";

// Approvals live at the top of the Cards page now.
export default function Page() {
  redirect("/cards");
}
