export type Role = {
  id: string;
  name: string;
  description: string;
  qualityContribution: string;
  imagePlaceholderId: string;
};

export type GameResult = {
  name: string;
  surname: string;
  score: number;
  timestamp: number;
};

export type User = {
    id: string;
    firstName: string;
    lastName: string;
}

export type Game = {
    id: string;
    userId: string;
    startTime: string;
    endTime: string;
    totalScore: number;
}
