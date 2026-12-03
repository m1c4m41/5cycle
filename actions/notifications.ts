"use server";
import { revalidatePath } from "next/cache";
import { deleteNotification, markAllRead, markRead } from "@/lib/notify";
import { assertActionsEnabled, userOrRedirect } from "@/lib/server";

export async function markAllReadAction(): Promise<void> {
  assertActionsEnabled();
  const user = await userOrRedirect();
  await markAllRead(user.id);
  revalidatePath("/", "layout");
  revalidatePath("/inbox");
}

export async function markReadAction(fd: FormData): Promise<void> {
  assertActionsEnabled();
  const user = await userOrRedirect();
  await markRead(user.id, String(fd.get("id") ?? ""), fd.get("read") !== "0");
  revalidatePath("/", "layout");
  revalidatePath("/inbox");
}

export async function deleteNotificationAction(fd: FormData): Promise<void> {
  assertActionsEnabled();
  const user = await userOrRedirect();
  await deleteNotification(user.id, String(fd.get("id") ?? ""));
  revalidatePath("/", "layout");
  revalidatePath("/inbox");
}
