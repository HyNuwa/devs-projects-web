import { NoticeForm } from '@/components/classifieds/NoticeForm';

export default async function EditNoticePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <NoticeForm key={id} id={id} />;
}
