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
  await prisma.redemption.deleteMany()
  await prisma.reward.deleteMany()
  await prisma.transaction.deleteMany()
  await prisma.membership.deleteMany()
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
