import { UpcomingEventsBlock } from '@/components/events/UpcomingEventsBlock';
import { HomeClassifieds } from '@/components/home/HomeClassifieds';
import { HomeExperiences } from '@/components/home/HomeExperiences';
import { HomeHero } from '@/components/home/HomeHero';
import { HomeStatsBand } from '@/components/home/HomeStatsBand';
import { HomeTutoring } from '@/components/home/HomeTutoring';
import { HomeUploadPrompt } from '@/components/home/HomeUploadPrompt';
import { RecentResources } from '@/components/home/RecentResources';

/** The Portada, composed section by section as the concept's «Main» and «MovilInicio». */
export default function Home() {
  return (
    <div className="pb-12 lg:pb-14">
      <HomeHero />
      <RecentResources />
      <UpcomingEventsBlock />
      <HomeExperiences />
      <HomeClassifieds />
      <HomeTutoring />
      <HomeUploadPrompt />
      <HomeStatsBand />
    </div>
  );
}
