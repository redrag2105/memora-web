export type ExpertSortOption = "rating" | "experience" | "name";

export interface Expert {
  id: string;
  name: string;
  specialty: string;
  location: string;
  bio: string;
  experience: number;
  rating: number;
  tags: string[];
  image: string;
}
