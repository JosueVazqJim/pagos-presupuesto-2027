import { redirect } from "next/navigation";
import { HOME_BY_ROLE, requireUser } from "@/lib/auth";

/** La raíz manda a cada usuario a la página de inicio de su rol. */
export default async function HomePage() {
  const user = await requireUser();
  redirect(HOME_BY_ROLE[user.role]);
}
