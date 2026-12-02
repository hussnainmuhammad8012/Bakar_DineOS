import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

export const metadata: Metadata = { title: 'Dashboard — DineOS' };

export default function DashboardHomePage() {
  redirect('/home');
}
