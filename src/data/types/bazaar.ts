export type Product = {
  id: string;
  name: string;
  category: "apparel" | "jewelry" | "music" | "digital";
  digital: boolean;
  price: number;
  image: string;
  description: string;
  featured?: boolean;
};

export type Purchase = { id: string; label: string; amount: number; date: string };
