export interface Species {
  id: string;
  common_name: string;
  scientific_name: string;
  ideal_temp_min: number;
  ideal_temp_max: number;
  ideal_humid_min: number;
  ideal_humid_max: number;
  care_instruction: string;
  image_url: string;
  author_id: string | null;
}

export interface SpeciesListResponse {
  data: Species[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
