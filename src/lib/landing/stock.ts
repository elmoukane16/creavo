/** Free photos of an everyday annoyance. Shared by the server, which searches, and the screen, which shows the source. */
export interface Credit { author: string; link: string; source: "Pexels" | "Pixabay" }
export interface StockPhoto extends Credit { id: string; /** Server side only: where the file is. */ small?: string; large?: string }
/** What must never illustrate a problem: injuries, illness, people shown badly, or a visible brand. Read from the library's own description. */
export const UNFIT = /\b(blood|bloody|wound|injur\w*|sick\w*|ill|illness|disease|hospital|surgery|medical|acne|rash|scar|eczema|pain|death|dead|corpse|nude|naked|nudity|sexy|lingerie|obes\w*|overweight|cry|crying|depress\w*|drunk|poverty|poor|homeless|beggar|weapon|gun|knife attack|logo|logos|brand|branding|trademark|nike|adidas|apple|iphone|macbook|samsung|coca|cola|pepsi|starbucks|gucci|vuitton|chanel|before and after|before after)\b/i;
export const PEOPLE = /\b(woman|women|man|men|girl|girls|boy|boys|child|children|kid|kids|baby|people|person|portrait|face|selfie|model)\b/i;
/** Two to four plain English words. */
export const cleanQuery = (q: string | null) => (q ?? "").toLowerCase().replace(/[^a-z -]/g, " ").replace(/\s+/g, " ").trim().slice(0, 60);
