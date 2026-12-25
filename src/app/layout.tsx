import {Review} from '@/components/Review'
import './globals.css'
export const metadata={title:'ReVisit · Loyalty wallet',description:'Explore a restaurant loyalty programme from three perspectives.'}
export default function RootLayout({children}:{children:React.ReactNode}){
 return <html lang="en"><body className="min-h-screen bg-background text-foreground flex flex-col font-sans"><Review/>{children}</body></html>
}
