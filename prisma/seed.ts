import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

// Default tier config JSON
const DEFAULT_TIER_CONFIG = JSON.stringify([
  { name: "Silver",   minPoints: 0,    multiplier: 1.0  },
  { name: "Gold",     minPoints: 1000, multiplier: 1.25 },
  { name: "Platinum", minPoints: 5000, multiplier: 1.5  },
])

async function main() {
  console.log('Clearing old data...')
  await prisma.message.deleteMany().catch(() => {})
  await prisma.offerRedemption.deleteMany().catch(() => {})
  await prisma.offer.deleteMany().catch(() => {})
  await prisma.redemption.deleteMany()
  await prisma.reward.deleteMany()
  await prisma.transaction.deleteMany()
  await prisma.membership.deleteMany()
  await prisma.user.deleteMany()
  await prisma.menuItem.deleteMany()
  await prisma.restaurant.deleteMany()

  console.log('Creating Restaurants and Menus...')

  // RESTAURANT 1: Burger House
  const burgerHouseRewards = await prisma.reward.createManyAndReturn({
    data: [
      { restaurantId: 'placeholder', name: 'Free Fries',          pointsCost: 100, description: 'Get a free side of medium crispy fries.' },
      { restaurantId: 'placeholder', name: 'Double Patty Upgrade', pointsCost: 250, description: 'Upgrade any single burger to a double.' },
      { restaurantId: 'placeholder', name: 'Free Milkshake',       pointsCost: 400, description: 'Any flavor milkshake.' }
    ]
  }).catch(() => []) // will create via nested create below

  const burgerHouse = await prisma.restaurant.create({
    data: {
      name: 'Burger House',
      pointsPerCurrencyUnit: 10,
      currencyUnit: 100,
      welcomeBonus: 50,
      bonusExpiryDays: 7, 
      category: 'Fast Food',
      address: '12, Connaught Place, New Delhi',
      phone: '+91 98100 22333',
      coverImageUrl: 'https://images.unsplash.com/photo-1550547660-d9450f859349?w=800&q=80',
      tierConfig: DEFAULT_TIER_CONFIG,
      milestoneEvery: 10,
      rewards: {
        create: [
          { name: 'Free Fries',          pointsCost: 100, description: 'Get a free side of medium crispy fries.' },
          { name: 'Double Patty Upgrade', pointsCost: 250, description: 'Upgrade any single burger to a double.' },
          { name: 'Free Milkshake',       pointsCost: 400, description: 'Any flavor milkshake.' }
        ]
      },
      menuItems: {
        create: [
          { name: 'Classic Cheeseburger',   description: 'Juicy beef patty with melted cheddar.', price: 150, category: 'Burgers', imageUrl: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=400' },
          { name: 'BBQ Bacon Burger',        description: 'Crispy bacon, onion rings, BBQ sauce.',  price: 210, category: 'Burgers', imageUrl: 'https://images.unsplash.com/photo-1594212202875-5466c98ee424?w=400' },
          { name: 'Spicy Chicken Sandwich',  description: 'Fried chicken breast, spicy mayo.',      price: 180, category: 'Burgers', imageUrl: 'https://images.unsplash.com/photo-1606755962773-d324e0a13086?w=400' },
          { name: 'Vegan Delight',           description: 'Plant-based patty, avocado smash.',      price: 190, category: 'Burgers', imageUrl: 'https://images.unsplash.com/photo-1520072959219-c595dc870360?w=400' },
          { name: 'Large Fries',             description: 'Crispy golden french fries.',            price: 80,  category: 'Sides',   imageUrl: 'https://images.unsplash.com/photo-1576107232684-1279f3908594?w=400' },
          { name: 'Onion Rings',             description: 'Beer battered thick-cut rings.',         price: 100, category: 'Sides',   imageUrl: 'https://images.unsplash.com/photo-1639024471210-ea98aca6bd12?w=400' },
          { name: 'Mozzarella Sticks',       description: 'Served with marinara.',                  price: 120, category: 'Sides',   imageUrl: 'https://images.unsplash.com/photo-1530554521021-396a51d911a3?w=400' },
          { name: 'Vanilla Shake',           description: 'Thick creamy vanilla milkshake.',        price: 120, category: 'Drinks',  imageUrl: 'https://images.unsplash.com/photo-1572490122747-3968b75bb69c?w=400' },
          { name: 'Chocolate Shake',         description: 'Rich chocolate shake.',                  price: 120, category: 'Drinks',  imageUrl: 'https://images.unsplash.com/photo-1553177595-4de2bb0842b9?w=400' },
          { name: 'Fountain Soda',           description: 'Cola, Sprite, or Orange.',               price: 60,  category: 'Drinks',  imageUrl: 'https://images.unsplash.com/photo-1622483767028-3f66f32aef97?w=400' }
        ]
      }
    },
    include: { rewards: true }
  })

  // Set milestoneRewardId to "Free Fries" for Burger House
  const burgerFreeFries = burgerHouse.rewards.find(r => r.name === 'Free Fries')
  if (burgerFreeFries) {
    await prisma.restaurant.update({
      where: { id: burgerHouse.id },
      data: { milestoneRewardId: burgerFreeFries.id }
    })
  }

  // RESTAURANT 2: Spice & Silk
  const spiceAndSilk = await prisma.restaurant.create({
    data: {
      name: 'Spice & Silk',
      pointsPerCurrencyUnit: 5,
      currencyUnit: 100,
      welcomeBonus: 100,
      bonusExpiryDays: null, 
      category: 'Premium Dining',
      address: '47, Khan Market, New Delhi',
      phone: '+91 98765 11200',
      coverImageUrl: 'https://images.unsplash.com/photo-1600891964092-4316c288032e?w=800&q=80',
      tierConfig: JSON.stringify([
        { name: "Bronze",   minPoints: 0,    multiplier: 1.0  },
        { name: "Silver",   minPoints: 2000, multiplier: 1.2  },
        { name: "Gold",     minPoints: 8000, multiplier: 1.5  },
        { name: "Platinum", minPoints: 20000,multiplier: 2.0  },
      ]),
      milestoneEvery: 5, // Free dessert every 5th visit
      rewards: {
        create: [
          { name: 'Free Dessert',        pointsCost: 300, description: 'Choose any dessert from the menu.' },
          { name: 'Appetizer Sampler',   pointsCost: 600, description: 'A massive premium appetizer sampler.' }
        ]
      },
      menuItems: {
        create: [
          { name: 'Butter Chicken',         description: 'Rich tomato gravy.',                 price: 450, category: 'Mains',    imageUrl: 'https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?w=400' },
          { name: 'Lamb Rogan Josh',        description: 'Slow-cooked Kashmir style.',          price: 550, category: 'Mains',    imageUrl: 'https://images.unsplash.com/photo-1544025162-83b382d6b7b2?w=400' },
          { name: 'Paneer Tikka Masala',    description: 'Cottage cheese in spicy gravy.',      price: 380, category: 'Mains',    imageUrl: 'https://images.unsplash.com/photo-1565557623262-b51cbac5c7a4?w=400' },
          { name: 'Dal Makhani',            description: 'Overnight simmered black lentils.',   price: 320, category: 'Mains',    imageUrl: 'https://images.unsplash.com/photo-1546833999-b9f581a1996d?w=400' },
          { name: 'Garlic Naan',            description: 'Fresh tandoor baked.',                price: 80,  category: 'Breads',   imageUrl: 'https://images.unsplash.com/photo-1626200419189-39c8eb00be99?w=400' },
          { name: 'Butter Naan',            description: 'Glazed with hot butter.',             price: 60,  category: 'Breads',   imageUrl: 'https://images.unsplash.com/photo-1601050690597-df0568f70950?w=400' },
          { name: 'Tandoori Roti',          description: 'Whole wheat flatbread.',              price: 40,  category: 'Breads',   imageUrl: 'https://images.unsplash.com/photo-1631452180519-c0ae2460b64d?w=400' },
          { name: 'Gulab Jamun',            description: 'Sweet dumplings in syrup.',            price: 150, category: 'Desserts', imageUrl: 'https://images.unsplash.com/photo-1593179357116-681b312788e3?w=400' },
          { name: 'Rasmalai',               description: 'Cottage cheese in sweetened milk.',   price: 180, category: 'Desserts', imageUrl: 'https://images.unsplash.com/photo-1628198971488-82ab81140df0?w=400' },
          { name: 'Mango Lassi',            description: 'Sweet yogurt drink.',                 price: 120, category: 'Desserts', imageUrl: 'https://images.unsplash.com/photo-1570776859567-28f09200aa00?w=400' }
        ]
      }
    },
    include: { rewards: true }
  })

  // Set milestoneRewardId to "Free Dessert" for Spice & Silk
  const spiceDessert = spiceAndSilk.rewards.find(r => r.name === 'Free Dessert')
  if (spiceDessert) {
    await prisma.restaurant.update({
      where: { id: spiceAndSilk.id },
      data: { milestoneRewardId: spiceDessert.id }
    })
  }

  // RESTAURANT 3: The Daily Grind
  const dailyGrind = await prisma.restaurant.create({
    data: {
      name: 'The Daily Grind',
      pointsPerCurrencyUnit: 20,
      currencyUnit: 100,
      welcomeBonus: 25,
      bonusExpiryDays: null,
      category: 'Cafe',
      address: '8, Hauz Khas Village, New Delhi',
      phone: '+91 99110 77654',
      coverImageUrl: 'https://images.unsplash.com/photo-1497935586351-b67a49e012bf?w=800&q=80',
      tierConfig: DEFAULT_TIER_CONFIG,
      milestoneEvery: 10, // Free coffee every 10th visit
      rewards: {
        create: [
          { name: 'Free Espresso Shot',      pointsCost: 50,  description: 'Add an extra shot to any drink.' },
          { name: 'Any Pastry',              pointsCost: 150, description: 'Choose any pastry from the counter.' },
          { name: 'Free Signature Coffee',   pointsCost: 300, description: 'Any large specialty coffee.' }
        ]
      },
      menuItems: {
        create: [
          { name: 'Cappuccino',       description: 'Classic espresso and steamed milk.',  price: 180, category: 'Hot Coffee',  imageUrl: 'https://images.unsplash.com/photo-1509042239860-f550ce710b93?w=400' },
          { name: 'Caramel Macchiato',description: 'Vanilla, espresso, caramel drizzle.', price: 210, category: 'Hot Coffee',  imageUrl: 'https://images.unsplash.com/photo-1485601264665-cbaf5baadb0f?w=400' },
          { name: 'Flat White',       description: 'Espresso with microfoam.',            price: 190, category: 'Hot Coffee',  imageUrl: 'https://images.unsplash.com/photo-1582882297802-126b80145c2f?w=400' },
          { name: 'Iced Latte',       description: 'Chilled espresso and milk.',          price: 200, category: 'Cold Brews', imageUrl: 'https://images.unsplash.com/photo-1517701550927-30cf4ba1dba1?w=400' },
          { name: 'Cold Brew',        description: 'Slow steeped for 12 hours.',          price: 220, category: 'Cold Brews', imageUrl: 'https://images.unsplash.com/photo-1461023058943-07cb1ce11666?w=400' },
          { name: 'Frappuccino',      description: 'Blended ice coffee.',                 price: 250, category: 'Cold Brews', imageUrl: 'https://images.unsplash.com/photo-1572490122747-3968b75bb69c?w=400' },
          { name: 'Butter Croissant', description: 'Flaky and warm.',                     price: 120, category: 'Pastries',   imageUrl: 'https://images.unsplash.com/photo-1555507036-ab1f40ce88f4?w=400' },
          { name: 'Blueberry Muffin', description: 'Freshly baked daily.',                price: 150, category: 'Pastries',   imageUrl: 'https://images.unsplash.com/photo-1607958996333-41aef7caefaa?w=400' },
          { name: 'Avocado Toast',    description: 'Sourdough, chili flakes.',            price: 280, category: 'Food',       imageUrl: 'https://images.unsplash.com/photo-1603048297172-c92544798d5e?w=400' },
          { name: 'Egg Sandwich',     description: 'Brioche bun, soft scramble.',         price: 250, category: 'Food',       imageUrl: 'https://images.unsplash.com/photo-1550547660-d9450f859349?w=400' }
        ]
      }
    },
    include: { rewards: true }
  })

  // Set milestoneRewardId to "Free Signature Coffee" for The Daily Grind
  const grindCoffee = dailyGrind.rewards.find(r => r.name === 'Free Signature Coffee')
  if (grindCoffee) {
    await prisma.restaurant.update({
      where: { id: dailyGrind.id },
      data: { milestoneRewardId: grindCoffee.id }
    })
  }

  console.log(`✅ Burger House created (ID: ${burgerHouse.id}) — milestone: every 10 visits → Free Fries`)
  console.log(`✅ Spice & Silk created (ID: ${spiceAndSilk.id}) — milestone: every 5 visits → Free Dessert`)
  console.log(`✅ The Daily Grind created (ID: ${dailyGrind.id}) — milestone: every 10 visits → Free Signature Coffee`)

  // ─── Seed Customers (12 realistic customers for Burger House) ──────────────
  console.log("Creating demo customers + visit history...")

  const customers = [
    { name: "Aarav Mehta", phone: "9000000001" },
    { name: "Diya Sharma", phone: "9000000002" },
    { name: "Ishaan Verma", phone: "9000000003" },
    { name: "Ananya Iyer", phone: "9000000004" },
    { name: "Kabir Singh", phone: "9000000005" },
    { name: "Meera Nair", phone: "9000000006" },
    { name: "Rohan Gupta", phone: "9000000007" },
    { name: "Sara Khan", phone: "9000000008" },
    { name: "Vivaan Patel", phone: "9000000009" },
    { name: "Nisha Kapoor", phone: "9000000010" },
    { name: "Arjun Bose", phone: "9000000011" },
    { name: "Zoya Ali", phone: "9000000012" },
  ]

  // Helper to create EARN visits with controlled recency/frequency
  const addEarnVisit = async (
    membershipId: string,
    daysAgo: number,
    bill: number,
    points: number,
    visitNumber: number,
    feedback?:
      | {
          ratings: { food: number; service: number; ambience: number; value: number }
          overallRating: number
          favoriteDishIds: string[]
          feedbackMode?: "NORMAL" | "ENHANCED"
          issueDishIds?: string[]
          microIssues?: Partial<Record<"food" | "service" | "ambience" | "value", string[]>>
        }
      | null
  ) => {
    const createdAt = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000)
    const favoriteDishIds = feedback?.favoriteDishIds ?? []
    const feedbackMode = feedback?.feedbackMode === "ENHANCED" ? "ENHANCED" : "NORMAL"
    const issueDishIds = feedback?.issueDishIds ?? []
    const microIssues = feedback?.microIssues ?? {}
    const favoriteDishIdsCsv = favoriteDishIds.length ? favoriteDishIds.join(",") : null
    await prisma.transaction.create({
      data: {
        membershipId,
        billAmount: bill,
        pointsAwarded: points,
        type: "EARN",
        visitNumber,
        createdAt,
        hasFeedback: Boolean(feedback),
        favoriteDishIds: favoriteDishIdsCsv,
        feedbackData: feedback
          ? JSON.stringify({
              ratings: feedback.ratings,
              overallRating: feedback.overallRating,
              favoriteDishIds,
              feedbackMode,
              issueDishIds,
              microIssues,
            })
          : null,
      } as any,
    })
    await prisma.membership.update({
      where: { id: membershipId },
      data: {
        pointsBalance: { increment: points },
        lifetimePointsEarned: { increment: points },
      },
    })
  }

  // Create users + memberships + transactions
  const burgerMenuItems = await prisma.menuItem.findMany({
    where: { restaurantId: burgerHouse.id },
    select: { id: true, name: true },
  })
  const fallbackDishId = burgerMenuItems[0]?.id
  if (!fallbackDishId) throw new Error("No menu items found for Burger House; cannot seed feedback.")
  const byName = (name: string) => burgerMenuItems.find((x) => x.name === name)?.id
  const classicBurgerId = byName("Classic Cheeseburger") ?? fallbackDishId
  const bbqBurgerId = byName("BBQ Bacon Burger") ?? classicBurgerId
  const mozzarellaSticksId = byName("Mozzarella Sticks") ?? fallbackDishId
  const largeFriesId = byName("Large Fries") ?? bbqBurgerId

  for (let i = 0; i < customers.length; i++) {
    const c = customers[i]
    const user = await prisma.user.create({
      data: { phoneNumber: c.phone, name: c.name },
    })
    const membership = await prisma.membership.create({
      data: { userId: user.id, restaurantId: burgerHouse.id, pointsBalance: 0, lifetimePointsEarned: 0 },
    })

    // Create different behavioral patterns
    if (i <= 2) {
      // Champions: frequent + recent + higher bills
      await addEarnVisit(membership.id, 2, 850, 85, 1, {
        ratings: { food: 5, service: 4, ambience: 5, value: 4 },
        overallRating: 5,
        favoriteDishIds: [classicBurgerId, largeFriesId].filter(Boolean) as string[],
      })
      await addEarnVisit(membership.id, 8, 620, 62, 2, {
        ratings: { food: 5, service: 4, ambience: 4, value: 4 },
        overallRating: 5,
        favoriteDishIds: [classicBurgerId].filter(Boolean) as string[],
      })
      // Dish: Mozzarella Sticks (low current signal)
      await addEarnVisit(membership.id, 15, 540, 54, 3, {
        ratings: { food: 2, service: 3, ambience: 2, value: 3 },
        overallRating: 3,
        favoriteDishIds: [mozzarellaSticksId].filter(Boolean) as string[],
        feedbackMode: "ENHANCED",
        issueDishIds: [mozzarellaSticksId].filter(Boolean) as string[],
        microIssues: {
          food: ["taste_off", "not_fresh"],
          ambience: ["not_clean"],
        },
      })
      await addEarnVisit(membership.id, 22, 780, 78, 4, null)

      // Dish: Classic Cheeseburger (prev signal, a bit worse)
      await addEarnVisit(membership.id, 35, 460, 46, 5, i <= 1 ? {
        ratings: { food: 3, service: 3, ambience: 3, value: 3 },
        overallRating: 3,
        favoriteDishIds: [classicBurgerId].filter(Boolean) as string[],
        feedbackMode: "ENHANCED",
        issueDishIds: [classicBurgerId].filter(Boolean) as string[],
        microIssues: {
          food: ["portion_small"],
          service: ["wrong_order"],
        },
      } : null)
    } else if (i <= 5) {
      // Loyal: recent, moderate frequency
      await addEarnVisit(
        membership.id,
        5,
        420,
        42,
        1,
        i === 5
          ? {
              ratings: { food: 4, service: 4, ambience: 4, value: 4 },
              overallRating: 4,
              favoriteDishIds: [classicBurgerId].filter(Boolean) as string[],
              feedbackMode: "ENHANCED",
              issueDishIds: [classicBurgerId].filter(Boolean) as string[],
              microIssues: { service: ["slow_wait"] },
            }
          : {
              ratings: { food: 4, service: 4, ambience: 4, value: 4 },
              overallRating: 4,
              favoriteDishIds: [classicBurgerId].filter(Boolean) as string[],
            }
      )
      await addEarnVisit(membership.id, 18, 310, 31, 2, null)
      await addEarnVisit(membership.id, 28, 520, 52, 3, null)
    } else if (i <= 7) {
      // Newly active: very recent but low frequency
      await addEarnVisit(
        membership.id,
        4,
        260,
        26,
        1,
        i === 6
          ? {
              ratings: { food: 3, service: 3, ambience: 4, value: 4 },
              overallRating: 4,
              favoriteDishIds: [largeFriesId].filter(Boolean) as string[],
              feedbackMode: "ENHANCED",
              issueDishIds: [largeFriesId].filter(Boolean) as string[],
              microIssues: { food: ["portion_small"] },
            }
          : {
              ratings: { food: 4, service: 3, ambience: 4, value: 4 },
              overallRating: 4,
              favoriteDishIds: [largeFriesId].filter(Boolean) as string[],
            }
      )
      await addEarnVisit(membership.id, 12, 180, 18, 2, null)
    } else if (i <= 9) {
      // At risk: last visit 45-55 days ago
      await addEarnVisit(membership.id, 48, 300, 30, 1, null)
      await addEarnVisit(membership.id, 75, 240, 24, 2, null)
      // Within last 90 days, prev-window feedback for Mozzarella Sticks
      await addEarnVisit(membership.id, 58, 500, 50, 3, {
        ratings: { food: 3, service: 4, ambience: 3, value: 4 },
        overallRating: 4,
        favoriteDishIds: [mozzarellaSticksId].filter(Boolean) as string[],
        feedbackMode: "ENHANCED",
        issueDishIds: [mozzarellaSticksId].filter(Boolean) as string[],
        microIssues: { ambience: ["seating_uncomfortable"], food: ["taste_off"] },
      })
    } else {
      // Churned: last visit 120+ days ago
      await addEarnVisit(membership.id, 140, 220, 22, 1, null)
      await addEarnVisit(membership.id, 72, 410, 41, 2, {
        ratings: { food: 3, service: 3, ambience: 3, value: 2 },
        overallRating: 3,
        favoriteDishIds: [bbqBurgerId].filter(Boolean) as string[],
        feedbackMode: "ENHANCED",
        issueDishIds: [bbqBurgerId].filter(Boolean) as string[],
        microIssues: { value: ["too_expensive"], service: ["slow_wait"] },
      })
    }

    // Add an inbox welcome message so Inbox isn't empty
    await prisma.message.create({
      data: {
        membershipId: membership.id,
        restaurantId: burgerHouse.id,
        kind: "SYSTEM",
        status: "READ",
        title: `Welcome to ${burgerHouse.name}`,
        body: "This is a seeded demo message so your inbox feels alive immediately.",
        ctaLabel: "Open wallet",
        ctaHref: `/c/${burgerHouse.id}`,
        readAt: new Date(),
      },
    })
  }

  console.log("✅ Seeded customers (Burger House):")
  customers.forEach((c) => console.log(`- ${c.name} (${c.phone})`))

  // ─── Seed Voucher Offers (Burger House) ────────────────────────────────────
  console.log("Creating demo voucher offers...")
  await prisma.offer.createMany({
    data: [
      {
        restaurantId: burgerHouse.id,
        name: "10% off next bill",
        description: "Valid once. Minimum bill ₹500. Show code at checkout.",
        type: "PERCENT_OFF",
        value: 10,
        rulesJson: JSON.stringify({
          minBill: 500,
          maxUsesTotal: 200,
          maxUsesPerMember: 1,
          codeValidity: { kind: "DAYS", days: 7 },
          campaign: { ends: "NEVER" },
        }),
        isActive: true,
      },
      {
        restaurantId: burgerHouse.id,
        name: "₹100 off on bills above ₹700",
        description: "Valid once. Minimum bill ₹700. Show code at checkout.",
        type: "FLAT_OFF",
        value: 100,
        rulesJson: JSON.stringify({
          minBill: 700,
          codeValidity: { kind: "DAYS", days: 14 },
          campaign: { ends: "NEVER" },
        }),
        isActive: true,
      },
      {
        restaurantId: burgerHouse.id,
        name: "Free dessert on your next visit",
        description: "Show code at checkout to claim your free dessert.",
        type: "FREE_ITEM",
        value: null,
        rulesJson: JSON.stringify({
          minBill: 0,
          codeValidity: { kind: "TODAY_EOD" },
          campaign: { ends: "NEVER" },
        }),
        isActive: true,
      },
    ],
  })

  console.log("✅ Demo offers created for Burger House")
  console.log('Seeding finished.')
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
