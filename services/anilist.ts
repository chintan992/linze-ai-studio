
// IMPORTANT: You need to register your own application on AniList to get a client ID.
// Go to https://anilist.co/settings/api and create a new client.
// Use 'Implicit Grant' for the redirect URI. Your redirect URI should be the URL where this app is hosted.
// For local development, you might use something like http://localhost:5173/
const CLIENT_ID = 'YOUR_CLIENT_ID'; // Replace with your AniList Client ID
const REDIRECT_URI = window.location.origin + window.location.pathname;
const API_URL = 'https://graphql.anilist.co';
const OAUTH_URL = `https://anilist.co/api/v2/oauth/authorize?client_id=${CLIENT_ID}&redirect_uri=${REDIRECT_URI}&response_type=token`;

// --- Authentication ---
export const handleLogin = () => {
    if (CLIENT_ID === 'YOUR_CLIENT_ID') {
        alert('Please set your AniList Client ID in services/anilist.ts');
        return;
    }
    window.location.href = OAUTH_URL;
};

export const handleLogout = () => {
    localStorage.removeItem('anilist_token');
    window.location.reload();
};

export const getTokenFromUrl = (): string | null => {
    const hash = window.location.hash.substring(1);
    const params = new URLSearchParams(hash);
    const accessToken = params.get('access_token');
    if (accessToken) {
        localStorage.setItem('anilist_token', accessToken);
        window.location.hash = ''; // Clear the hash
        return accessToken;
    }
    return localStorage.getItem('anilist_token');
};

// --- API Fetcher ---
export const fetchAniList = async <T,>(query: string, variables: Record<string, any> = {}, token?: string | null): Promise<T> => {
    const headers: HeadersInit = {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
    };

    if (token) {
        headers['Authorization'] = 'Bearer ' + token;
    }

    const response = await fetch(API_URL, {
        method: 'POST',
        headers,
        body: JSON.stringify({
            query,
            variables,
        }),
    });

    if (!response.ok) {
        const error = await response.json();
        throw new Error(error.errors?.[0]?.message || 'Failed to fetch from AniList API');
    }

    const result = await response.json();
    return result.data as T;
};


// --- GraphQL Queries ---
const mediaFragment = `
  fragment mediaFragment on Media {
    id
    title {
      romaji
      english
    }
    coverImage {
      extraLarge
      color
    }
    format
    status
    seasonYear
    averageScore
    genres
  }
`;

export const GET_BROWSE_DATA = `
  query ($season: MediaSeason, $seasonYear: Int, $page: Int, $perPage: Int) {
    trending: Page(page: $page, perPage: $perPage) {
      media(sort: TRENDING_DESC, type: ANIME, isAdult: false) {
        ...mediaFragment
      }
    }
    popular: Page(page: $page, perPage: $perPage) {
      media(sort: POPULARITY_DESC, type: ANIME, isAdult: false) {
        ...mediaFragment
      }
    }
    seasonal: Page(page: $page, perPage: $perPage) {
      media(season: $season, seasonYear: $seasonYear, sort: POPULARITY_DESC, type: ANIME, isAdult: false) {
        ...mediaFragment
      }
    }
  }
  ${mediaFragment}
`;

export const SEARCH_ANIME = `
  query ($search: String, $page: Int, $perPage: Int, $sort: [MediaSort], $genre_in: [String], $format_in: [MediaFormat], $status_in: [MediaStatus], $season: MediaSeason, $seasonYear: Int) {
    Page(page: $page, perPage: $perPage) {
      pageInfo {
        total
        currentPage
        lastPage
        hasNextPage
        perPage
      }
      media(search: $search, type: ANIME, sort: $sort, genre_in: $genre_in, format_in: $format_in, status_in: $status_in, season: $season, seasonYear: $seasonYear, isAdult: false) {
        ...mediaFragment
      }
    }
  }
  ${mediaFragment}
`;

export const GET_ANIME_DETAILS = `
  query ($id: Int) {
    Media(id: $id, type: ANIME) {
      id
      title {
        romaji
        english
        native
      }
      coverImage {
        extraLarge
        large
        color
      }
      bannerImage
      description(asHtml: false)
      format
      status
      episodes
      duration
      season
      seasonYear
      averageScore
      genres
      studios {
        nodes {
          name
        }
      }
      relations {
        edges {
          relationType(version: 2)
          node {
            ...mediaFragment
          }
        }
      }
      recommendations(sort: RATING_DESC) {
        nodes {
          mediaRecommendation {
            ...mediaFragment
          }
        }
      }
      mediaListEntry {
        id
        status
        score
        progress
      }
    }
  }
  ${mediaFragment}
`;

export const GET_VIEWER = `
  query {
    Viewer {
      id
      name
      avatar {
        large
      }
      bannerImage
    }
  }
`;

export const GET_USER_LISTS = `
  query ($userId: Int, $status: MediaListStatus, $sort: [MediaListSort]) {
    Page(page: 1, perPage: 50) {
      mediaList(userId: $userId, status: $status, type: ANIME, sort: $sort) {
        id
        status
        score
        progress
        media {
          ...mediaFragment
        }
      }
    }
  }
  ${mediaFragment}
`;

export const SAVE_MEDIA_LIST_ENTRY = `
  mutation ($mediaId: Int, $status: MediaListStatus, $score: Float, $progress: Int) {
    SaveMediaListEntry(mediaId: $mediaId, status: $status, score: $score, progress: $progress) {
      id
      status
      score
      progress
    }
  }
`;
