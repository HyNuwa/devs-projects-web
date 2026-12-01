import { NoticeDetail } from '@/components/classifieds/NoticeDetail';

export default async function ClassifiedNoticePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <NoticeDetail key={id} id={id} />;
}
