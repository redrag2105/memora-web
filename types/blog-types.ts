export interface Blog {
  id: string;
  title: string;
  image: string;
  createdAt: string;
  status: boolean;
  excerpt?: string;
  category?: string;
}

export type BlogStatusFilter = "all" | "published" | "archived";
