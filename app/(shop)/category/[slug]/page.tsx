import { redirect } from 'next/navigation';

export default function CategoryRedirect({ params }: { params: { slug: string } }) {
  redirect(`/shop?category=${encodeURIComponent(params.slug)}`);
}
