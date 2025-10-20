
export interface User {
  id: number;
  name: string;
  avatar: {
    large: string;
  };
  bannerImage: string;
}

export interface FuzzyDate {
  year: number;
  month: number;
  day: number;
}

export interface Media {
  id: number;
  title: {
    romaji: string;
    english: string;
    native: string;
  };
  coverImage: {
    extraLarge: string;
    large: string;
    color: string;
  };
  bannerImage: string;
  description: string;
  format: string;
  status: string;
  episodes: number;
  duration: number;
  season: string;
  seasonYear: number;
  averageScore: number;
  genres: string[];
  studios: {
    nodes: { name: string }[];
  };
  relations: {
    edges: {
      relationType: string;
      node: Media;
    }[];
  };
  recommendations: {
    nodes: {
      mediaRecommendation: Media;
    }[];
  };
  mediaListEntry?: MediaListEntry;
}

export interface MediaListEntry {
    id: number;
    status: 'CURRENT' | 'PLANNING' | 'COMPLETED' | 'DROPPED' | 'PAUSED' | 'REPEATING';
    score: number;
    progress: number;
}

export interface PageInfo {
  total: number;
  perPage: number;
  currentPage: number;
  lastPage: number;
  hasNextPage: boolean;
}

export interface PageData<T> {
  media: T[];
  pageInfo: PageInfo;
}

export type MediaListStatus = 'CURRENT' | 'PLANNING' | 'COMPLETED' | 'DROPPED' | 'PAUSED' | 'REPEATING';
