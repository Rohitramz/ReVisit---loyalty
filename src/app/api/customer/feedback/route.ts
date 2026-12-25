import {automatic} from "@/lib/journeys"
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
      favoriteDishIds, // string[] — up to 3 dish IDs
      feedbackMode, // "NORMAL" | "ENHANCED"
      issueDishIds, // string[] — optional (ENHANCED only)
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

    const lists = [favoriteDishIds ?? [], issueDishIds ?? []];
    if (
      lists.some(
        (x) =>
          !Array.isArray(x) ||
          x.length > 3 ||
          x.some((id: unknown) => typeof id !== "string"),
      ) ||
      JSON.stringify(microIssues ?? {}).length > 2000
    )
      return NextResponse.json(
        { error: "Check dish choices." },
        { status: 400 },
      );
    const ids = [...new Set<string>(lists.flat())];
    if (
      ids.length &&
      (await prisma.menuItem.count({
        where: { restaurantId, id: { in: ids } },
      })) !== ids.length
    )
      return denied();
    const response=await prisma.$transaction(async (db) => {
      const cafe = await db.restaurant.findUniqueOrThrow({
        where: { id: restaurantId },
      });
      const points =
        mode === "ENHANCED"
          ? cafe.enhancedFeedbackBonusPoints
          : cafe.normalFeedbackBonusPoints;
      const feedback = {
        ratings: Object.fromEntries(
          FEEDBACK_CRITERIA.map((k) => [k, ratings[k]]),
        ),
        overallRating,
        comment: comment.trim(),
        submitted: new Date(),
        points,
        feedbackMode: mode,
        favoriteDishIds: lists[0],
        issueDishIds: mode === "ENHANCED" ? lists[1] : [],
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
    if(response.ok)await automatic(restaurantId,["recover","goal"],membership.id,transactionId)
    return response
  } catch {
    return NextResponse.json(
      {
        error: "Could not record feedback. Check your wallet before retrying.",
      },
      { status: 500 },
    );
  }
}
