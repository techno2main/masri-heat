export type Poll = {
  id: string;
  question: string;
  options: { id: string; label: string; votes: number }[];
  closesAt: string;
  closed?: boolean;
  myVote?: string | null;
};
