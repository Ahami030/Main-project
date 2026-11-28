// app/api/chat/[userId]/route.ts
import { NextResponse } from "next/server";
import Chat from "@/models/Chat";
import { connectMongoDB } from "@/lib/mongo";
import { requireSession, getUser } from "@/lib/apiAuth";

export async function GET(
  req: Request,
  context: { params: Promise<{ userId: string }> }
) {
  // was unauthenticated — anyone could read any user's chat by guessing the id
  const sessionOrRes = await requireSession();
  if (sessionOrRes instanceof NextResponse) return sessionOrRes;
  const me = getUser(sessionOrRes);

  const { userId } = await context.params; // ✅ ต้อง await
  if (me.role !== "admin" && me.role !== "employee" && me.id !== userId) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  await connectMongoDB();

  // lean: read-only, polled every 1–3s with the whole history — skip building a full
  // Mongoose document per message (old messages may lack newer fields; clients treat
  // missing the same as the default)
  const chats = await Chat.find({ userId })
    .sort({ createdAt: 1 })
    .lean();

  return NextResponse.json(chats);
}
