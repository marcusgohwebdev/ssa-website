import InfoPage from "@/components/InfoPage";
export const metadata = { title: "Contact us" };
const ITEMS = [
  ["Address", "To add."], ["Phone, email and WhatsApp", "To add."],
  ["Social media", "Instagram, Facebook and YouTube links. To add."], ["Opening hours", "To add."],
] as const;
export default function Page() {
  return <InfoPage title="Contact us" sub="Questions about programmes, bookings or events." photo="adler" items={ITEMS} />;
}
