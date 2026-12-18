import Discover from "@/components/Discover";
import {campaigns} from "@/lib/campaigns";
import {developmentPreview} from "@/lib/development";
import {publicCatalog} from "@/lib/campaign-catalog";
export const dynamic='force-dynamic';
export default async function Home(){
  const items=developmentPreview?campaigns:await publicCatalog();
  return <Discover campaigns={items??[]} unavailable={items===null}/>;
}
