import type { Member } from "./types";
import { MEMBER_BATCH_1 } from "./mock/members-1";
import { MEMBER_BATCH_2 } from "./mock/members-2";

export const MEMBERS: Member[] = [...MEMBER_BATCH_1, ...MEMBER_BATCH_2];

export { POSTS } from "./mock/community";
export { ANNOUNCEMENTS } from "./mock/community";
export { EVENTS } from "./mock/events";
export { POLLS } from "./mock/polls";
export { NOTIFICATIONS } from "./mock/notifications";
export { GALLERY } from "./mock/gallery";
export { PREMIUM } from "./mock/membership";
export { PRODUCTS } from "./mock/bazaar";
export { INITIAL_PURCHASES } from "./mock/bazaar";
export { NEWSLETTERS } from "./mock/newsletters";
export { INITIAL_NEWSLETTER_SUBSCRIBERS } from "./mock/meta";
export { INVITATION_CODES } from "./mock/meta";
export { COMMUNITY_STATS } from "./mock/meta";
export { DEMO_ACCOUNTS } from "./mock/meta";
