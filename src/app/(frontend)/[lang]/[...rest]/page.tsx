import { notFound } from 'next/navigation'

// Hali mavjud bo‘lmagan har qanday manzil sayt qobig‘i ichida haqiqiy 404 oladi.
export default function CatchAll() {
  notFound()
}
