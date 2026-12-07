export interface Job {
  id: string;
  title: string;
  company: string;
  city: string;
  experience: string;
  posted_on: string;
  url: string;
  employment_type?: string;
  description?: string;
}

export interface JobsResponse {
  count: number;
  fresher_only: boolean;
  city: string | null;
  q: string | null;
  jobs: Job[];
}

export interface DatasetStats {
  raw_total: number;
  total_jobs: number;
  fresher_jobs: number;
  unique_companies: number;
  unique_cities: number;
  cities: string[];
  titles?: string[];
  dataset_note: string;
}

export interface JobFilters {
  city: string;
  q: string;
  fresherOnly: boolean;
}
