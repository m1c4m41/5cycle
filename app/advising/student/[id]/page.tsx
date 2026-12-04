import { redirect } from "next/navigation";

/** Old address: the student's plan now opens in the Planner tab. */
export default async function Old({ params }: { params: Promise<{ id: string }> }) {
  redirect(`/planner?student=${encodeURIComponent((await params).id)}`);
}
