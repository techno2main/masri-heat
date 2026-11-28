export const newId = (p: string) =>
  `${p}${Date.now().toString(36)}${Math.floor(Math.random() * 1000)}`;
