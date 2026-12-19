/* eslint-disable @next/next/no-img-element */
import InfoPage from "@/components/InfoPage";
export const metadata = { title: "About us" };
const ITEMS = [
  ["Heads", "Marcus and Janet lead the club: the morning go / no-go call, staffing and safety review."],
  ["Coaches", "Our coaching team, with a short profile for each coach."],
  ["Certification", "Which courses lead to which certificates, and how levels are recorded."],
  ["Asian Yachting Academy (AYA)", "Our coaches are AYA coaches. AYA runs the coaching and certification on the water."],
] as const;
export default function Page() {
  return <InfoPage title="About us" sub="Who runs the club and who coaches on the water." photo="sailcoach" items={ITEMS}
    extra={{ "Asian Yachting Academy (AYA)": <img src="/img/aya.png" alt="Asian Yachting Academy logo" width={96} height={96} /> }} />;
}
