import { issues, ItemRating, Receipt } from "@/lib/club";
import { automatic } from "@/lib/journeys";
import { allow, denied } from "@/lib/review";
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

// The 4 feedback criteria customers rate
const FEEDBACK_CRITERIA = ["food", "service", "ambience", "value"] as const;
type Category = (typeof FEEDBACK_CRITERIA)[number];

export async function POST(request: Request) {
  if (!(await allow(request, "customer"))) return denied();
  try {
    const {
      userId,
      restaurantId,
      transactionId,
      comment = "",
      ratings, // { food: 1-5, service: 1-5, ambience: 1-5, value: 1-5 }
      items, // string[] — up to 3 dish IDs
      feedbackMode, // "NORMAL" | "ENHANCED"
      legacy, // string[] — optional (ENHANCED only)
      microIssues, // { food?: string[]; service?: string[]; ambience?: string[]; value?: string[] } (ENHANCED only)
    } = await request.json();

    if (
      !userId ||
      !restaurantId ||
      !ratings ||
      typeof transactionId !== "string" ||
      !transactionId ||
      typeof comment !== "string" ||
      comment.length > 600
    ) {
      return NextResponse.json(
        { success: false, error: "Missing parameters" },
        { status: 400 },
      );
    }

    // Validate all 4 categories are present and in range
    for (const cat of FEEDBACK_CRITERIA) {
      const val = ratings[cat];
      if (!Number.isInteger(val) || val < 1 || val > 5) {
        return NextResponse.json(
          { success: false, error: `Invalid rating for ${cat}` },
          { status: 400 },
        );
      }
    }

    const membership = await prisma.membership.findUnique({
      where: { userId_restaurantId: { userId, restaurantId } },
    });

    if (!membership) {
      return NextResponse.json(
        { success: false, error: "Membership not found" },
        { status: 404 },
      );
    }

    const mode = feedbackMode === "ENHANCED" ? "ENHANCED" : "NORMAL";

    // Compute overall rating (average of all 4 sub-ratings)
    const categoryValues = FEEDBACK_CRITERIA.map(
      (c: Category) => ratings[c] as number,
    );
    const overallRating = Math.round(
      categoryValues.reduce((a, b) => a + b, 0) / categoryValues.length,
    );

    const visit = await prisma.transaction.findFirst({
      where: { id: transactionId, membershipId: membership.id, type: "EARN" },
    });
    const order = JSON.parse(visit?.receipt || "null") as Receipt | null;
    if (
      !order ||
      !Array.isArray(items) ||
      items.length !== order.lines.length ||
      new Set(items.map((i) => i?.id)).size !== items.length ||
      items.some(
        (i) =>
          !i ||
          !order.lines.some((l) => l.id === i.id) ||
          !Number.isInteger(i.score) ||
          i.score < 1 ||
          i.score > 5 ||
          typeof i.favorite !== "boolean" ||
          typeof i.issue !== "string" ||
          (i.issue && (!issues.includes(i.issue) || i.score > 3)) ||
          (i.favorite && i.score < 4),
      ) ||
      JSON.stringify(microIssues ?? {}).length > 2000
    )
      return NextResponse.json(
        { error: "Rate each purchased item once." },
        { status: 400 },
      );
    const checked: ItemRating[] = items.map(
      ({ id, score, issue, favorite }) => ({ id, score, issue, favorite }),
    );
    const lists = [
      checked.filter((i) => i.favorite).map((i) => i.id),
      checked.filter((i) => i.issue || i.score <= 2).map((i) => i.id),
    ];
    const response = await prisma.$transaction(async (db) => {
      const cafe = await db.restaurant.findUniqueOrThrow({
        where: { id: restaurantId },
      });
      const points =
        mode === "ENHANCED"
          ? cafe.enhancedFeedbackBonusPoints
          : cafe.normalFeedbackBonusPoints;
      const feedback = {
        items: checked,
        ratings: Object.fromEntries(
          FEEDBACK_CRITERIA.map((k) => [k, ratings[k]]),
        ),
        overallRating,
        comment: comment.trim(),
        submitted: new Date(),
        points,
        feedbackMode: mode,
        favoriteDishIds: lists[0],
        issueDishIds: lists[1],
        microIssues: mode === "ENHANCED" ? (microIssues ?? {}) : {},
      };
      const saved = await db.transaction.updateMany({
        where: {
          id: transactionId,
          membershipId: membership.id,
          type: "EARN",
          billAmount: { gt: 0 },
          hasFeedback: false,
        },
        data: {
          hasFeedback: true,
          feedbackData: JSON.stringify(feedback),
          favoriteDishIds: lists[0].join(",") || null,
        },
      });
      if (!saved.count)
        return NextResponse.json(
          { error: "This visit has already been reviewed or is unavailable." },
          { status: 409 },
        );
      if (points > 0) {
        await db.membership.update({
          where: { id: membership.id },
          data: { pointsBalance: { increment: points } },
        });
        await db.transaction.create({
          data: {
            membershipId: membership.id,
            billAmount: 0,
            pointsAwarded: points,
            type: "BONUS",
            description: "Feedback bonus",
            reference: "feedback:" + transactionId,
          },
        });
      }
      await db.message.create({
        data: {
          membershipId: membership.id,
          restaurantId,
          kind: "SYSTEM",
          title: "Thanks for reviewing " + cafe.name,
          body:
            (points ? "You earned " + points + " feedback points. " : "") +
            "Look here for replies from the café.",
          ctaLabel: "Open wallet",
          ctaHref: "/c/" + restaurantId,
        },
      });
      return NextResponse.json({
        success: true,
        pointsAwarded: points,
        overallRating,
      });
    });
    if (response.ok)
      await automatic(
        restaurantId,
        ["recover", "goal"],
        membership.id,
        transactionId,
      );
    return response;
  } catch {
    return NextResponse.json(
      {
        error: "Could not record feedback. Check your wallet before retrying.",
      },
      { status: 500 },
    );
  }
}
