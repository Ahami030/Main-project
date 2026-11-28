// app/api/chat/users/route.ts
import { NextResponse } from "next/server";
import Chat from "@/models/Chat";
import User from "@/app/models/User";
import Quotation from "@/app/models/Quotation";
import { connectMongoDB } from "@/lib/mongo";

type LatestRow = {
  _id: unknown; // customer's userId (ObjectId)
  message?: string;
  fileName?: string;
  fileUrl?: string;
  fileType?: string;
  createdAt: Date;
  latestUserMessageTime: Date | null;
};

export async function GET() {
  try {
    await connectMongoDB();

    // One aggregation instead of 3 queries per customer — this route is polled every 3s
    // by every open admin page. Newest-first within each user → $first = latest message.
    const rows = await Chat.aggregate<LatestRow>([
      { $sort: { userId: -1, createdAt: -1 } }, // walks the {userId, createdAt} index backwards
      {
        $group: {
          _id: "$userId",
          message: { $first: "$message" },
          fileName: { $first: "$fileName" },
          fileUrl: { $first: "$fileUrl" },
          fileType: { $first: "$fileType" },
          createdAt: { $first: "$createdAt" },
          // latest message the customer sent (unread badge); null if they never wrote
          latestUserMessageTime: {
            $max: { $cond: [{ $eq: ["$senderRole", "user"] }, "$createdAt", null] },
          },
        },
      },
      // only customers who wrote at least once (was: distinct userId where senderRole "user")
      { $match: { latestUserMessageTime: { $ne: null } } },
    ]);

    const users = await User.find({ _id: { $in: rows.map((r) => r._id) } }, { name: 1, email: 1 })
      .lean<{ _id: unknown; name?: string; email: string }[]>();
    const userById = new Map(users.map((u) => [String(u._id), u]));

    const usersWithChats = rows.map((r) => {
      const user = userById.get(String(r._id));
      return {
        userId: String(r._id),
        user: user ? { name: user.name, email: user.email } : null,
        latestMessage: r.message || r.fileName || "",
        latestFileType: r.fileUrl ? (r.fileType || "file") : null,
        latestMessageTime: r.createdAt,
        latestUserMessageTime: r.latestUserMessageTime,
      };
    });

    // Sort by latest message time (descending)
    const sortedUsers = usersWithChats.sort((a, b) => {
      const timeA = new Date(a.latestMessageTime).getTime();
      const timeB = new Date(b.latestMessageTime).getTime();
      return timeB - timeA;
    });

    const newRfqCount = await Quotation.countDocuments({ status: "sent" });

    return NextResponse.json({ users: sortedUsers, newRfqCount });
  } catch (error) {
    console.error("Error fetching users:", error);
    return NextResponse.json(
      { error: "Failed to fetch users" },
      { status: 500 }
    );
  }
}
