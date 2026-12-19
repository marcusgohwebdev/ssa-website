import InfoPage from "@/components/InfoPage";
import { EVENTS } from "@/lib/content";
export const metadata = { title: "Events" };
export default function Page() {
  return <InfoPage title="Events" sub="Club events through the year." photo="loctudy" items={EVENTS} />;
}
