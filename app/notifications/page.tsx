import { redirect } from "next/navigation";

/** The notifications page is now the inbox. */
export default function NotificationsPage() {
  redirect("/inbox");
}
