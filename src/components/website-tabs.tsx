import { Tabs } from "./ui";
import { href, type SP } from "@/lib/filters";
export function WebsiteTabs({ active, sp }: { active: string; sp: SP }) { return <Tabs label="Websites" items={[["homepages", "Homepages"], ["paginas", "Pagina's"], ["content", "Contentanalyse"]].map(([k, l]) => ({ label: l!, active: active === k, href: href(`/websites/${k}`, sp) }))} />; }
