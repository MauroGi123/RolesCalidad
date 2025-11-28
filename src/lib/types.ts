export type Role = {
  id: string;
  name: string;
  description: string;
  qualityContribution: string;
  imagePlaceholderId: string;
};

export type GameResult = {
  id: string; // Document ID from Firestore
  name: string;
  surname: string;
  score: number;
  time: number;
  timestamp: number;
};
