import InfoPage from "@/components/InfoPage";
import { FACILITIES } from "@/lib/content";
export const metadata = { title: "Facilities" };
export default function Page() {
  return <InfoPage title="Facilities" sub="Everything on site, from boats to a hot shower after." photo="funchal" items={FACILITIES} />;
}
