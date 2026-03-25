import prisma from "@/lib/prisma"

export type MessageKind = "SYSTEM" | "OFFER" | "CAMPAIGN"
export type MessageStatus = "UNREAD" | "READ" | "ARCHIVED"

export async function createMessage(input: {
  membershipId: string
  restaurantId: string
  kind?: MessageKind
  status?: MessageStatus
  title: string
  body?: string | null
  ctaLabel?: string | null
  ctaHref?: string | null
}) {
  return prisma.message.create({
    data: {
      membershipId: input.membershipId,
      restaurantId: input.restaurantId,
      kind: input.kind ?? "SYSTEM",
      status: input.status ?? "UNREAD",
      title: input.title,
      body: input.body ?? null,
      ctaLabel: input.ctaLabel ?? null,
      ctaHref: input.ctaHref ?? null,
    },
  })
}

