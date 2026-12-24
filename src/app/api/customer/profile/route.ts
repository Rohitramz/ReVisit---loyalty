import {allow,denied} from "@/lib/review"
import { NextRequest, NextResponse } from "next/server"
import prisma from "@/lib/prisma"

export async function POST(request: NextRequest) {
  if(!await allow(request,"customer"))return denied()
  try {
    const { userId, name, city, favoriteCuisine } = await request.json()

    if (!userId || !name) {
      return NextResponse.json(
        { success: false, error: "userId and name are required." },
        { status: 400 }
      )
    }

    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: {
        name,
        // we can store city/cuisine in future schema updates, but for now we'll just update the name
      }
    })

    return NextResponse.json({ success: true, user: updatedUser })
  } catch (error: any) {
    console.error("Error updating profile:", error.message)
    return NextResponse.json(
      { success: false, error: "Failed to update profile." },
      { status: 500 }
    )
  }
}
